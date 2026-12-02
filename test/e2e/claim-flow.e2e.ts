/**
 * End-to-end gasless claim on a local fork of Celo mainnet (anvil). Run: npm run test:e2e
 *
 * Real cNGN, real DoziClaimsV2 bytecode, Dozi's tagged clients, the real pay verb and the real
 * relay code (liveRelayDeps). A maker with 0 CELO signs; the relayer submits; the maker is paid.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawn, execFileSync, type ChildProcess } from "node:child_process";
import { readFileSync } from "node:fs";
import { createPublicClient, encodeDeployData, erc20Abi, getAddress, http, parseEther, type Address, type Hex } from "viem";
import { generatePrivateKey, privateKeyToAccount } from "viem/accounts";
import { celo } from "viem/chains";
import { verifyTx } from "@celo/attribution-tags";
import { createTaggedWalletClient } from "../../lib/dozi/clients";
import { ADDRESSES } from "../../lib/dozi/config";
import { doziClaimsV2Abi } from "../../lib/dozi/abi/doziClaimsV2";
import { claimTypedData } from "../../lib/dozi/claimTypedData";
import { pay } from "../../lib/dozi";
import { relayClaim } from "../../lib/dozi/relay";
import { liveRelayDeps } from "../../lib/dozi/relayLive";
import { openDb } from "../../lib/dozi/store/db";

const TAG = "celo_0fa20309f0d2";
const PORT = 8600 + Math.floor(Math.random() * 300);
const RPC = `http://127.0.0.1:${PORT}`;
const V1 = "0xd60fd5028fa77f6bbc78f0b644f898417655b969" as Address; // holds the rider's 300 cNGN on mainnet
// anvil's default funded dev keys
const OWNER_KEY = "0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80" as Hex;
const AGENT_KEY = "0x59c6995e998f97a5a0044966f0945389dc9e86dae88c7a8412f4603b6b78690d" as Hex;
const RELAYER_KEY = "0x5de4111afa1a4b94908f83103eb1f1706367c2e68ca870fc3fb9a804cdab365a" as Hex;

let anvil: ChildProcess | undefined;
const hasAnvil = (() => {
  try {
    execFileSync("anvil", ["--version"], { stdio: "ignore" });
    return true;
  } catch {
    return false;
  }
})();

test("gasless claim on a Celo mainnet fork: maker with 0 CELO is paid, every Dozi tx is tagged", { skip: !hasAnvil && "anvil not installed", timeout: 180_000 }, async (t) => {
  anvil = spawn("anvil", ["--fork-url", process.env.FORK_URL ?? "https://forno.celo.org", "--port", String(PORT), "--silent"], { stdio: "ignore" });
  t.after(() => anvil?.kill());
  const pub = createPublicClient({ chain: celo, transport: http(RPC) });
  for (let i = 0; i < 60; i++) {
    if (await pub.getChainId().then(() => true, () => false)) break;
    await new Promise((r) => setTimeout(r, 500));
  }
  assert.equal(await pub.getChainId(), 42220);

  const tagged = (key: Hex) => createTaggedWalletClient({ account: privateKeyToAccount(key), chain: celo, transport: http(RPC), attributionTag: TAG });
  const owner = tagged(OWNER_KEY);
  const agent = tagged(AGENT_KEY);
  const maker = privateKeyToAccount(generatePrivateKey());
  const tagOf = async (hash: Hex) => (await verifyTx({ client: pub, hash }))?.codes ?? [];

  // 1. Deploy v2 (via the tagged sendTransaction, as in production).
  const bytecode = JSON.parse(readFileSync("contracts/out/DoziClaimsV2.sol/DoziClaimsV2.json", "utf8")).bytecode.object as Hex;
  const deployHash = await agent.sendTransaction({ to: null, data: encodeDeployData({ abi: doziClaimsV2Abi, bytecode, args: [ADDRESSES.cngn, owner.account.address, agent.account.address, 30n * 86_400n] }) });
  const contract = getAddress((await pub.waitForTransactionReceipt({ hash: deployHash })).contractAddress!);
  assert.ok((await tagOf(deployHash)).includes(TAG), "deploy tagged");

  // 2. Owner allowlists the maker.
  const addHash = await owner.writeContract({ address: contract, abi: doziClaimsV2Abi, functionName: "addPayee", args: [maker.address] });
  await pub.waitForTransactionReceipt({ hash: addHash });
  assert.ok((await tagOf(addHash)).includes(TAG), "addPayee tagged");

  // 3. Fund the agent with real cNGN from the v1 contract (impersonated on the fork).
  await pub.request({ method: "anvil_impersonateAccount" as never, params: [V1] as never });
  await pub.request({ method: "anvil_setBalance" as never, params: [V1, "0x" + parseEther("1").toString(16)] as never });
  const v1Wallet = createTaggedWalletClient({ account: V1, chain: celo, transport: http(RPC), attributionTag: TAG });
  const amount = 300_000_000n; // ₦300
  await pub.waitForTransactionReceipt({ hash: await v1Wallet.writeContract({ address: ADDRESSES.cngn, abi: erc20Abi, functionName: "transfer", args: [agent.account.address, amount] }) });

  // 4. Agent locks the maker's share with the real pay verb.
  const payment = await pay({ publicClient: pub as never, walletClient: agent, claimsAddress: contract, orderId: "E2E-1", payees: [{ address: maker.address, amount }] });
  const claimId = payment.claims[0].claimId;
  assert.ok((await tagOf(payment.createHash)).includes(TAG), "createClaims tagged");

  // 5. The maker (0 CELO) signs; the real relay code submits from the tagged relayer.
  assert.equal(await pub.getBalance({ address: maker.address }), 0n);
  const deadline = BigInt(Math.floor(Date.now() / 1000) + 1800);
  const signature = await maker.signTypedData(claimTypedData(contract, claimId, maker.address, deadline));
  Object.assign(process.env, { RPC_URL: RPC, RELAYER_PRIVATE_KEY: RELAYER_KEY, AGENT_PRIVATE_KEY: AGENT_KEY, ATTRIBUTION_TAG: TAG });
  const db = await openDb(":memory:");
  const res = await relayClaim(liveRelayDeps(db, contract), { claimId, deadline, signature });

  assert.equal(res.status, "success");
  assert.equal(res.tagged, true, "relayed claim tagged");
  assert.equal(await pub.readContract({ address: ADDRESSES.cngn, abi: erc20Abi, functionName: "balanceOf", args: [maker.address] }), amount);
  assert.equal(await pub.getBalance({ address: maker.address }), 0n, "maker paid no gas");
  const [, , settled] = await pub.readContract({ address: contract, abi: doziClaimsV2Abi, functionName: "claims", args: [claimId] });
  assert.equal(settled, true);

  // 6. Replaying the same signature is refused before any gas is spent.
  await assert.rejects(relayClaim(liveRelayDeps(db, contract), { claimId, deadline, signature }), /already relayed/);
});
