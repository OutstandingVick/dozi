import { test } from "node:test";
import assert from "node:assert/strict";
import { verifyTypedData, type Address, type Hash, type Hex } from "viem";
import { generatePrivateKey, privateKeyToAccount } from "viem/accounts";
import { claimTypedData } from "../lib/dozi/claimTypedData";
import { relayClaim, RelayError, RATE_LIMIT, type OnchainClaim, type RelayDeps } from "../lib/dozi/relay";
import { testDb } from "./helpers";

const CONTRACT = "0x2222222222222222222222222222222222222222" as Address;
const TAG = "celo_0fa20309f0d2";
const tailor = privateKeyToAccount(generatePrivateKey());
const rider = privateKeyToAccount(generatePrivateKey());
const NOW = 1_900_000_000_000;
const deadline = BigInt(NOW / 1000 + 600);

const sign = (who = tailor, claimId = 1n, payee: Address = tailor.address, dl = deadline) => who.signTypedData(claimTypedData(CONTRACT, claimId, payee, dl));

async function deps(over: Partial<RelayDeps> & { claims?: Record<string, OnchainClaim> } = {}) {
  const claims: Record<string, OnchainClaim> = over.claims ?? {
    "1": { payee: tailor.address, settled: false, amount: 1_200_000_000n },
    "2": { payee: rider.address, settled: false, amount: 300_000_000n },
  };
  const sent: bigint[] = [];
  const d: RelayDeps = {
    db: await testDb(),
    contract: CONTRACT,
    relayer: "0x4729000000000000000000000000000000000000",
    attributionTag: TAG,
    now: () => NOW,
    readClaim: async (id) => claims[id.toString()],
    paused: async () => false,
    verifySignature: ({ payee, claimId, deadline: dl, signature }) => verifyTypedData({ address: payee, signature, ...claimTypedData(CONTRACT, claimId, payee, dl) }),
    simulate: async () => undefined,
    send: async ({ claimId }) => (sent.push(claimId), `0x${claimId.toString(16).padStart(64, "0")}` as Hash),
    waitFor: async () => "success",
    tagCodes: async () => [TAG],
    ...over,
  };
  return { d, sent };
}

const rejects = (p: Promise<unknown>, status: number, re?: RegExp) => assert.rejects(p, (e: unknown) => e instanceof RelayError && e.status === status && (!re || re.test(e.message)));

test("a valid payee signature is relayed, confirmed and tag-checked", async () => {
  const { d, sent } = await deps();
  const r = await relayClaim(d, { claimId: 1n, deadline, signature: await sign() });
  assert.equal(r.status, "success");
  assert.equal(r.tagged, true);
  assert.equal(r.payee, tailor.address);
  assert.deepEqual(sent, [1n]);
  const row = await d.db.get<{ status: string }>("SELECT status FROM relays WHERE claim_id = '1'");
  assert.equal(row?.status, "confirmed");
});

test("bad signature: someone else's key is rejected before any gas is spent", async () => {
  const { d, sent } = await deps();
  await rejects(relayClaim(d, { claimId: 1n, deadline, signature: await sign(rider, 1n, tailor.address) }), 401);
  await rejects(relayClaim(d, { claimId: 1n, deadline, signature: "0xdeadbeef" as Hex }), 401);
  assert.deepEqual(sent, []);
});

test("wrong claim: a signature for claim #2 can't claim #1, and a changed deadline fails", async () => {
  const { d, sent } = await deps();
  await rejects(relayClaim(d, { claimId: 1n, deadline, signature: await sign(rider, 2n, rider.address) }), 401);
  await rejects(relayClaim(d, { claimId: 1n, deadline: deadline - 1n, signature: await sign() }), 401);
  await rejects(relayClaim(d, { claimId: 9n, deadline, signature: await sign(tailor, 9n) }), 404);
  assert.deepEqual(sent, []);
});

test("expired, too-far deadlines, settled, paused and failing simulations are refused", async () => {
  const past = BigInt(NOW / 1000 - 1);
  const far = BigInt(NOW / 1000 + 2 * 24 * 3600);
  let { d } = await deps();
  await rejects(relayClaim(d, { claimId: 1n, deadline: past, signature: await sign(tailor, 1n, tailor.address, past) }), 400, /expired/);
  ({ d } = await deps());
  await rejects(relayClaim(d, { claimId: 1n, deadline: far, signature: await sign(tailor, 1n, tailor.address, far) }), 400, /too far/);
  ({ d } = await deps({ claims: { "1": { payee: tailor.address, settled: true, amount: 1n } } }));
  await rejects(relayClaim(d, { claimId: 1n, deadline, signature: await sign() }), 409, /already been claimed/);
  ({ d } = await deps({ paused: async () => true }));
  await rejects(relayClaim(d, { claimId: 1n, deadline, signature: await sign() }), 423);
  ({ d } = await deps({ simulate: async () => { throw new Error("execution reverted: SignatureExpired"); } }));
  await rejects(relayClaim(d, { claimId: 1n, deadline, signature: await sign() }), 422, /SignatureExpired/);
});

test("rate limit: a claim gets 3 attempts per 10 minutes, and is never relayed twice", async () => {
  const { d, sent } = await deps();
  const bad = await sign(rider, 1n, tailor.address);
  for (let i = 0; i < RATE_LIMIT.attempts; i++) await rejects(relayClaim(d, { claimId: 1n, deadline, signature: bad }), 401);
  await rejects(relayClaim(d, { claimId: 1n, deadline, signature: await sign() }), 429);
  // Another claim isn't affected.
  await relayClaim(d, { claimId: 2n, deadline, signature: await sign(rider, 2n, rider.address) });
  await rejects(relayClaim(d, { claimId: 2n, deadline, signature: await sign(rider, 2n, rider.address) }), 409, /already relayed/);
  assert.deepEqual(sent, [2n]);
});
