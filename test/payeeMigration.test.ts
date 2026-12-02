import { test } from "node:test";
import assert from "node:assert/strict";
import type { Address } from "viem";
import { currentPayees, payeeMigrationPlan } from "../lib/dozi/payeeMigration";
import { createDoziPublicClient } from "../lib/dozi/clients";
import { RIDER, STRANGER, TAILOR } from "./helpers";

const V1 = "0x1111111111111111111111111111111111111111" as Address;
const V2 = "0x2222222222222222222222222222222222222222" as Address;

/** Fake chain: v1 added tailor, rider, stranger, then removed stranger; v2 already has rider. */
function fakeClient() {
  const logs = {
    PayeeAdded: [
      { blockNumber: 10n, logIndex: 0, args: { payee: TAILOR } },
      { blockNumber: 10n, logIndex: 1, args: { payee: RIDER } },
      { blockNumber: 12n, logIndex: 0, args: { payee: STRANGER } },
    ],
    PayeeRemoved: [{ blockNumber: 13n, logIndex: 0, args: { payee: STRANGER } }],
  };
  const state: Record<string, Set<string>> = { [V1]: new Set([TAILOR, RIDER].map((a) => a.toLowerCase())), [V2]: new Set([RIDER.toLowerCase()]) };
  return {
    getBlockNumber: async () => 20n,
    getLogs: async ({ event, fromBlock, toBlock }: { event: { name: "PayeeAdded" | "PayeeRemoved" }; fromBlock: bigint; toBlock: bigint }) =>
      logs[event.name].filter((l) => l.blockNumber >= fromBlock && l.blockNumber <= toBlock),
    readContract: async ({ address, args }: { address: Address; args: [Address] }) => state[address].has(args[0].toLowerCase()),
  } as never;
}

test("current payees follow add/remove events in order and match contract state", async () => {
  assert.deepEqual(await currentPayees(fakeClient(), V1, 0n, 4n), [TAILOR, RIDER]);
});

test("migration plan lists only v1 payees missing on v2", async () => {
  const plan = await payeeMigrationPlan(fakeClient(), { address: V1, fromBlock: 0n }, V2);
  assert.deepEqual(plan, { v1Payees: [TAILOR, RIDER], missing: [TAILOR] });
});

test("reads the live v1 allowlist (tailor and rider)", { timeout: 60_000 }, async () => {
  const client = createDoziPublicClient({ CHAIN_ID: 42220 } as never);
  const payees = await currentPayees(client, "0xd60fd5028fa77f6bbc78f0b644f898417655b969", 84299921n);
  assert.deepEqual(new Set(payees.map((p) => p.toLowerCase())), new Set([TAILOR, RIDER].map((a) => a.toLowerCase())));
});

test("active contract: v1 by default, v2 when configured", async () => {
  const { activeClaims, V1 } = await import("../lib/dozi/deployments");
  assert.deepEqual(activeClaims({}).address, V1.address);
  assert.equal(activeClaims({}).version, 1);
  const v2 = activeClaims({ DOZI_CLAIMS_ADDRESS: "0x2222222222222222222222222222222222222222" });
  assert.equal(v2.version, 2);
  assert.equal(activeClaims({ NEXT_PUBLIC_DOZI_CLAIMS_ADDRESS: V1.address, NEXT_PUBLIC_DOZI_CLAIMS_VERSION: "1" }).version, 1);
  assert.throws(() => activeClaims({ DOZI_CLAIMS_VERSION: "3" }));
});
