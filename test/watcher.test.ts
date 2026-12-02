import { test } from "node:test";
import assert from "node:assert/strict";
import type { Address, Hash } from "viem";
import { getCursor, matchTransfers, pollTransfers, type IncomingTransfer, type WatchClient } from "../lib/dozi/watcher";
import { createInvoice, getInvoice } from "../lib/dozi/store/invoices";
import { eventsFor } from "../lib/dozi/store/db";
import { seededDb, STRANGER } from "./helpers";

const AGENT = "0x920F18447a0F97Ac55dA8C8BbcB6e1607B2c40C3" as Address;
const h = (n: number) => `0x${n.toString(16).padStart(64, "0")}` as Hash;
const transfer = (n: number, value: bigint, block = 100n): IncomingTransfer => ({ txHash: h(n), logIndex: 0, blockNumber: block, from: STRANGER, to: AGENT, value });

/** Fake chain: a head block and a list of logs; records getLogs ranges. */
function fakeChain(head: bigint, logs: { block: bigint; value: bigint; n: number }[]) {
  const calls: [bigint, bigint][] = [];
  const client: WatchClient = {
    getBlockNumber: async () => head,
    getLogs: async ({ fromBlock, toBlock }) => {
      calls.push([fromBlock, toBlock]);
      return logs
        .filter((l) => l.block >= fromBlock && l.block <= toBlock)
        .map((l) => ({ transactionHash: h(l.n), logIndex: 0, blockNumber: l.block, args: { from: STRANGER, to: AGENT, value: l.value } }));
    },
  };
  return { client, calls, setHead: (b: bigint) => (head = b) };
}

test("exact amount marks the matching invoice paid and logs it", async () => {
  const { db, productId } = await seededDb();
  const a = await createInvoice(db, productId);
  const b = await createInvoice(db, productId);
  const [r] = await matchTransfers(db, [transfer(1, b.amountAtomic)]);
  assert.deepEqual([r.kind, r.kind !== "unmatched" && r.invoiceId], ["paid", b.id]);
  assert.equal((await getInvoice(db, b.id))?.status, "paid");
  assert.equal((await getInvoice(db, b.id))?.payer, STRANGER);
  assert.equal((await getInvoice(db, a.id))?.status, "open");
  assert.equal((await eventsFor(db, b.id)).at(-1)?.kind, "invoice.paid");
});

test("unknown amounts (including the bare price without dust) match nothing and are logged once", async () => {
  const { db, productId } = await seededDb();
  const inv = await createInvoice(db, productId);
  const res = await matchTransfers(db, [transfer(2, 1_200_000n), transfer(3, inv.amountAtomic + 1000n)]);
  assert.deepEqual(res.map((r) => r.kind), ["unmatched", "unmatched"]);
  assert.equal((await getInvoice(db, inv.id))?.status, "open");
  await matchTransfers(db, [transfer(2, 1_200_000n)]);
  const logged = (await db.get<{ n: number }>("SELECT COUNT(*) n FROM events WHERE kind = 'transfer.unmatched'"))!;
  assert.equal(logged.n, 2);
});

test("a replayed transfer is never processed twice", async () => {
  const { db, productId } = await seededDb();
  const inv = await createInvoice(db, productId);
  await matchTransfers(db, [transfer(4, inv.amountAtomic)]);
  // A second invoice that happens to get the same amount later must not be paid by the old tx.
  const again = await matchTransfers(db, [transfer(4, inv.amountAtomic)]);
  assert.equal(again[0].kind, "replay");
  assert.equal((await db.get<{ n: number }>("SELECT COUNT(*) n FROM events WHERE kind = 'invoice.paid'"))!.n, 1);
});

test("an underpayment does not pay the invoice", async () => {
  const { db, productId } = await seededDb();
  const inv = await createInvoice(db, productId);
  assert.equal((await matchTransfers(db, [transfer(5, inv.amountAtomic - 1n)]))[0].kind, "unmatched");
  assert.equal((await getInvoice(db, inv.id))?.status, "open");
});

test("cursor starts at the head, honours confirmations and range limits, and only advances on commit", async () => {
  const { db } = await seededDb();
  const chain = fakeChain(1_000n, [
    { block: 1_001n, value: 1n, n: 10 },
    { block: 4_500n, value: 2n, n: 11 },
  ]);

  const first = await pollTransfers(chain.client, db, AGENT, { confirmations: 2n });
  assert.equal(first.transfers.length, 0);
  assert.equal(await getCursor(db), 998n); // head - confirmations, no backfill

  chain.setHead(5_000n);
  const a = await pollTransfers(chain.client, db, AGENT, { confirmations: 2n, maxRange: 2_000n });
  assert.deepEqual(chain.calls.at(-1), [999n, 2_998n]);
  assert.deepEqual(a.transfers.map((t) => t.value), [1n]);
  assert.equal(await getCursor(db), 998n); // not committed yet: a crash re-reads the same range
  a.commit();
  assert.equal(await getCursor(db), 2_998n);

  const b = await pollTransfers(chain.client, db, AGENT, { confirmations: 2n, maxRange: 2_000n });
  assert.deepEqual(chain.calls.at(-1), [2_999n, 4_998n]);
  assert.deepEqual(b.transfers.map((t) => t.value), [2n]);
  b.commit();
  assert.equal((await pollTransfers(chain.client, db, AGENT, { confirmations: 2n })).transfers.length, 0);
});
