import { test } from "node:test";
import assert from "node:assert/strict";
import { encodeFunctionData, erc20Abi, type Address, type Hash, type Hex } from "viem";
import { altanaWalletClient, AltanaExecuteError, doziMandate, mandateAllows } from "../lib/dozi/altana";
import { ADDRESSES } from "../lib/dozi/config";
import { doziClaimsAbi } from "../lib/dozi/doziClaims";
import { STRANGER, TAILOR } from "./helpers";

const CLAIMS = "0xd60fd5028fa77f6bbc78f0b644f898417655b969" as Address;
const WALLET = "0x920F18447a0F97Ac55dA8C8BbcB6e1607B2c40C3" as Address;
const mandate = doziMandate({ claims: CLAIMS, usdtPerDay: 5_000_000n, cngnPerDay: 10_000_000_000n, days: 7, now: 1_900_000_000_000 });

const approve = (token: Address) => ({ to: token, data: encodeFunctionData({ abi: erc20Abi, functionName: "approve", args: [CLAIMS, 1n] }) });
const transfer = (token: Address) => ({ to: token, data: encodeFunctionData({ abi: erc20Abi, functionName: "transfer", args: [STRANGER, 1n] }) });
const createClaims = { to: CLAIMS, data: encodeFunctionData({ abi: doziClaimsAbi, functionName: "createClaims", args: [`0x${"11".repeat(32)}`, [TAILOR], [1n]] }) };
const setAgent = { to: CLAIMS, data: encodeFunctionData({ abi: doziClaimsAbi, functionName: "setAgent", args: [STRANGER] }) };

test("mandate: caps, expiry and exactly the four call targets", async () => {
  assert.equal(mandate.expiry, 1_900_000_000 + 7 * 86_400);
  assert.deepEqual(mandate.permissions.spend.map((s) => [s.token, s.limit, s.period]), [
    [ADDRESSES.usdt, 5_000_000n, "day"],
    [ADDRESSES.cngn, 10_000_000_000n, "day"],
  ]);
  assert.equal(mandate.permissions.calls.length, 4);
  assert.throws(() => doziMandate({ claims: CLAIMS, usdtPerDay: 1n, cngnPerDay: 1n, days: 0 }));
});

test("mandate allows the verbs' calls and nothing else", async () => {
  const calls = mandate.permissions.calls;
  assert.ok(mandateAllows(calls, approve(ADDRESSES.usdt)));
  assert.ok(mandateAllows(calls, approve(ADDRESSES.cngn)));
  assert.ok(mandateAllows(calls, { to: ADDRESSES.textileReactor, data: "0xdeadbeef" }));
  assert.ok(mandateAllows(calls, createClaims));
  // Not allowed: token transfers (no "send"), other DoziClaims functions, other contracts.
  assert.ok(!mandateAllows(calls, transfer(ADDRESSES.usdt)));
  assert.ok(!mandateAllows(calls, transfer(ADDRESSES.cngn)));
  assert.ok(!mandateAllows(calls, setAgent));
  assert.ok(!mandateAllows(calls, approve(STRANGER)));
  assert.ok(!mandateAllows(calls, { to: STRANGER, data: "0x" }));
});

test("the Altana wallet client relays allowed calls and returns the relay tx hash", async () => {
  const sent: { to: Address; data?: Hex }[][] = [];
  const w = altanaWalletClient({
    address: WALLET,
    mandate: mandate.permissions.calls,
    execute: async (calls) => (sent.push(calls), { status: "CONFIRMED", transactionHash: `0x${"ab".repeat(32)}` as Hash }),
  });
  assert.equal(w.account.address, WALLET);
  const h = await w.writeContract({ address: CLAIMS, abi: doziClaimsAbi, functionName: "createClaims", args: [`0x${"11".repeat(32)}`, [TAILOR], [1n]], account: w.account, chain: undefined });
  assert.equal(h, `0x${"ab".repeat(32)}`);
  assert.equal(sent[0][0].data, createClaims.data);
  await w.sendTransaction({ to: ADDRESSES.textileReactor, data: "0xdeadbeef", value: 0n, account: w.account, chain: undefined });
  assert.equal(sent.length, 2);
});

test("calls outside the mandate never reach the relay, and failed intents throw", async () => {
  let relayed = 0;
  const ok = altanaWalletClient({ address: WALLET, mandate: mandate.permissions.calls, execute: async () => (relayed++, { status: "CONFIRMED", transactionHash: "0x1" as Hash }) });
  await assert.rejects(ok.writeContract({ address: ADDRESSES.usdt, abi: erc20Abi, functionName: "transfer", args: [STRANGER, 1n], account: ok.account, chain: undefined }), AltanaExecuteError);
  await assert.rejects(ok.sendTransaction({ to: ADDRESSES.textileReactor, data: "0x", value: 1n, account: ok.account, chain: undefined }), /native value/);
  assert.equal(relayed, 0);
  const failing = altanaWalletClient({ address: WALLET, mandate: mandate.permissions.calls, execute: async () => ({ status: "FAILED", transactionHash: "0x2" as Hash }) });
  await assert.rejects(failing.writeContract({ address: CLAIMS, abi: doziClaimsAbi, functionName: "createClaims", args: [`0x${"11".repeat(32)}`, [TAILOR], [1n]], account: failing.account, chain: undefined }), (e: unknown) => e instanceof AltanaExecuteError && e.hash === "0x2");
});

test("without a granted session, altana mode refuses to start", async () => {
  const { loadAltanaWallet } = await import("../lib/dozi/altana");
  const { AltanaNotReadyError } = await import("../lib/dozi/signer");
  await assert.rejects(loadAltanaWallet({ ATTRIBUTION_TAG: "celo_0fa20309f0d2" } as never, { ALTANA_SESSION_FILE: "/nonexistent.json" }), AltanaNotReadyError);
});

import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { generatePrivateKey, privateKeyToAccount } from "viem/accounts";
import { markRevoked, readSessionRecord, saveGrantedSession, sessionKeyInfo } from "../lib/dozi/altanaStore";

test("session store accepts only sessions for Dozi's own key, and records revocation", async () => {
  const key = generatePrivateKey();
  const env = { ALTANA_SESSION_KEY: key, ALTANA_SESSION_FILE: join(mkdtempSync(join(tmpdir(), "dozi-")), "s.json") };
  const mine = sessionKeyInfo(env)!;
  assert.equal(mine.address, privateKeyToAccount(key).address);
  const base = { walletAddress: WALLET, keyId: "0x" + "aa".repeat(32), expiry: Math.floor(Date.now() / 1000) + 3600, permissions: {} };

  assert.throws(() => saveGrantedSession({ ...base, publicKey: privateKeyToAccount(generatePrivateKey()).publicKey }, env), /not for Dozi's session key/);
  assert.throws(() => saveGrantedSession({ ...base, publicKey: mine.publicKey, expiry: 1 }, env), /expiry/);
  saveGrantedSession({ ...base, publicKey: mine.publicKey }, env);
  assert.equal(readSessionRecord(env)?.walletAddress, WALLET);

  markRevoked("0x01", env);
  assert.ok(readSessionRecord(env)?.revokedAt);
  const { loadAltanaWallet } = await import("../lib/dozi/altana");
  await assert.rejects(loadAltanaWallet({ ATTRIBUTION_TAG: "celo_0fa20309f0d2" } as never, env), /revoked by the owner/);
});
