import { formatUnits, parseAbiItem, type Address, type Hash } from "viem";
import { ADDRESSES } from "./config";
import { kvGet, kvSet, logEvent, type Db } from "./store/db";
import { findByPayTx, findOpenByAmount, transition } from "./store/invoices";

export const TRANSFER_EVENT = parseAbiItem("event Transfer(address indexed from, address indexed to, uint256 value)");
const CURSOR_KEY = "watcher.lastBlock";

export type IncomingTransfer = {
  txHash: Hash;
  logIndex: number;
  blockNumber: bigint;
  from: Address;
  to: Address;
  value: bigint;
};

/** The subset of a viem public client the watcher needs (easy to fake in tests). */
export type WatchClient = {
  getBlockNumber(): Promise<bigint>;
  getLogs(args: {
    address: Address;
    event: typeof TRANSFER_EVENT;
    args: { to: Address };
    fromBlock: bigint;
    toBlock: bigint;
  }): Promise<{ transactionHash: Hash | null; logIndex: number | null; blockNumber: bigint | null; args: { from?: Address; to?: Address; value?: bigint } }[]>;
};

export type PollOptions = {
  /** Blocks to wait before trusting a log (reorg safety). */
  confirmations?: bigint;
  /** Max blocks per getLogs call (public RPC limits). */
  maxRange?: bigint;
  /** Where to start the first time. Defaults to the current head: no backfill of old transfers. */
  startBlock?: bigint;
};

export async function getCursor(db: Db): Promise<bigint | undefined> {
  const v = await kvGet(db, CURSOR_KEY);
  return v === undefined ? undefined : BigInt(v);
}

/**
 * Fetch new USD₮ transfers to `agent` since the persisted cursor, oldest first.
 * Call `commit()` after the transfers are handled to advance the cursor, so a crash
 * mid-processing re-reads them (handling is idempotent by tx hash).
 */
export async function pollTransfers(client: WatchClient, db: Db, agent: Address, opts: PollOptions = {}) {
  const confirmations = opts.confirmations ?? 1n;
  const maxRange = opts.maxRange ?? 2_000n;
  const head = (await client.getBlockNumber()) - confirmations;

  let last = await getCursor(db);
  if (last === undefined) {
    last = (opts.startBlock ?? head + 1n) - 1n;
    await kvSet(db, CURSOR_KEY, last.toString());
  }
  if (head <= last) return { transfers: [] as IncomingTransfer[], toBlock: last, commit: async () => undefined };

  const toBlock = head - last > maxRange ? last + maxRange : head;
  const logs = await client.getLogs({ address: ADDRESSES.usdt, event: TRANSFER_EVENT, args: { to: agent }, fromBlock: last + 1n, toBlock });

  const transfers: IncomingTransfer[] = logs
    .filter((l) => l.transactionHash && l.blockNumber !== null && l.args.value !== undefined && l.args.from && l.args.to)
    .map((l) => ({
      txHash: l.transactionHash!.toLowerCase() as Hash,
      logIndex: l.logIndex ?? 0,
      blockNumber: l.blockNumber!,
      from: l.args.from!,
      to: l.args.to!,
      value: l.args.value!,
    }))
    .sort((a, b) => (a.blockNumber === b.blockNumber ? a.logIndex - b.logIndex : a.blockNumber < b.blockNumber ? -1 : 1));

  return { transfers, toBlock, commit: () => kvSet(db, CURSOR_KEY, toBlock.toString()) };
}

export type MatchResult =
  | { kind: "paid"; invoiceId: string; transfer: IncomingTransfer }
  | { kind: "replay"; invoiceId: string; transfer: IncomingTransfer }
  | { kind: "unmatched"; transfer: IncomingTransfer };

/**
 * Match each transfer to the one open invoice with exactly that amount and mark it paid.
 * Idempotent: a tx hash that already paid an invoice (or was already logged as unmatched) is skipped.
 */
export async function matchTransfers(db: Db, transfers: IncomingTransfer[]): Promise<MatchResult[]> {
  const results: MatchResult[] = [];
  for (const t of transfers) {
    const already = await findByPayTx(db, t.txHash);
    if (already) {
      results.push({ kind: "replay", invoiceId: already.id, transfer: t });
      continue;
    }
    const invoice = await findOpenByAmount(db, t.value);
    if (!invoice) {
      const seen = await db.get("SELECT 1 FROM events WHERE kind = 'transfer.unmatched' AND json_extract(data, '$.txHash') = ?", [t.txHash]);
      if (!seen) await logEvent(db, null, "transfer.unmatched", `USD₮ ${formatUnits(t.value, 6)} from ${t.from} matches no open invoice`, t);
      results.push({ kind: "unmatched", transfer: t });
      continue;
    }
    await db.tx(async (tx) => {
      await transition(tx, invoice.id, "open", "paid", { payTxHash: t.txHash, payer: t.from });
      await logEvent(tx, invoice.id, "invoice.paid", `received ${formatUnits(t.value, 6)} USD₮ from ${t.from}`, t);
    });
    results.push({ kind: "paid", invoiceId: invoice.id, transfer: t });
  }
  return results;
}
