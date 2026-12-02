import { randomBytes, randomInt } from "node:crypto";
import { parseUnits } from "viem";
import type { Db } from "./db";
import { getProduct } from "./products";

export type InvoiceStatus = "open" | "paid" | "held" | "settled" | "rejected" | "failed";

export type Invoice = {
  id: string;
  productId: string;
  customerNote: string;
  /** Exact USD₮ (atomic) the customer must send. */
  amountAtomic: bigint;
  status: InvoiceStatus;
  payTxHash: string | null;
  payer: string | null;
  orderId: string | null;
  receipt: unknown | null;
  createdAt: string;
  updatedAt: string;
};

type Row = {
  id: string;
  product_id: string;
  customer_note: string;
  amount_atomic: string;
  status: InvoiceStatus;
  pay_tx_hash: string | null;
  payer: string | null;
  order_id: string | null;
  receipt: string | null;
  created_at: string;
  updated_at: string;
};

const fromRow = (r: Row): Invoice => ({
  id: r.id,
  productId: r.product_id,
  customerNote: r.customer_note,
  amountAtomic: BigInt(r.amount_atomic),
  status: r.status,
  payTxHash: r.pay_tx_hash,
  payer: r.payer,
  orderId: r.order_id,
  receipt: r.receipt ? JSON.parse(r.receipt) : null,
  createdAt: r.created_at,
  updatedAt: r.updated_at,
});

/** Allowed status changes. Anything else is a bug and throws. */
export const TRANSITIONS: Record<InvoiceStatus, InvoiceStatus[]> = {
  open: ["paid"],
  paid: ["held", "settled", "failed"],
  held: ["paid", "rejected"], // owner approve re-queues as paid (guards run again); reject ends it
  failed: ["paid", "settled"], // retry / resume after a failure midway
  settled: [],
  rejected: [],
};

export const MAX_DUST = 99n;

export class InvoiceError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "InvoiceError";
  }
}

/**
 * Create an invoice whose amount is the product price plus 1–99 atomic units of USD₮ "dust",
 * unique among open invoices, so an incoming transfer maps to exactly one invoice.
 */
export async function createInvoice(db: Db, productId: string, note = "", usdtDecimals = 6): Promise<Invoice> {
  const product = await getProduct(db, productId);
  if (!product) throw new InvoiceError(`unknown product ${productId}`);
  const base = parseUnits(product.priceUsdt, usdtDecimals);
  const taken = new Set(
    (await db.all<{ amount_atomic: string }>("SELECT amount_atomic FROM invoices WHERE status = 'open'")).map((r) => BigInt(r.amount_atomic)),
  );
  const free: bigint[] = [];
  for (let d = 1n; d <= MAX_DUST; d++) if (!taken.has(base + d)) free.push(base + d);
  if (free.length === 0) throw new InvoiceError(`all ${MAX_DUST} unique amounts for ${product.name} are in use by open invoices`);
  const amount = free[randomInt(free.length)];
  const id = `inv_${randomBytes(6).toString("hex")}`;
  await db.run("INSERT INTO invoices (id, product_id, customer_note, amount_atomic, status) VALUES (?, ?, ?, ?, 'open')", [
    id,
    productId,
    note.slice(0, 2000),
    amount.toString(),
  ]);
  return (await getInvoice(db, id))!;
}

export async function getInvoice(db: Db, id: string): Promise<Invoice | undefined> {
  const r = await db.get<Row>("SELECT * FROM invoices WHERE id = ?", [id]);
  return r && fromRow(r);
}

export async function listInvoices(db: Db, status?: InvoiceStatus): Promise<Invoice[]> {
  const rows = status
    ? await db.all<Row>("SELECT * FROM invoices WHERE status = ? ORDER BY created_at DESC", [status])
    : await db.all<Row>("SELECT * FROM invoices ORDER BY created_at DESC");
  return rows.map(fromRow);
}

export async function findOpenByAmount(db: Db, amountAtomic: bigint): Promise<Invoice | undefined> {
  const r = await db.get<Row>("SELECT * FROM invoices WHERE status = 'open' AND amount_atomic = ?", [amountAtomic.toString()]);
  return r && fromRow(r);
}

export async function findByPayTx(db: Db, txHash: string): Promise<Invoice | undefined> {
  const r = await db.get<Row>("SELECT * FROM invoices WHERE pay_tx_hash = ?", [txHash.toLowerCase()]);
  return r && fromRow(r);
}

/** Atomically move an invoice from `from` to `to`. Throws if it isn't in `from` or the move isn't allowed. */
export async function transition(db: Db, id: string, from: InvoiceStatus, to: InvoiceStatus, fields: { payTxHash?: string; payer?: string; orderId?: string; receipt?: unknown } = {}): Promise<Invoice> {
  if (!TRANSITIONS[from].includes(to)) throw new InvoiceError(`invalid transition ${from} -> ${to}`);
  const res = await db.run(
    `UPDATE invoices SET status = @to,
       pay_tx_hash = COALESCE(@payTxHash, pay_tx_hash),
       payer = COALESCE(@payer, payer),
       order_id = COALESCE(@orderId, order_id),
       receipt = COALESCE(@receipt, receipt),
       updated_at = strftime('%Y-%m-%dT%H:%M:%fZ','now')
     WHERE id = @id AND status = @from`,
    {
      id,
      from,
      to,
      payTxHash: fields.payTxHash?.toLowerCase() ?? null,
      payer: fields.payer ?? null,
      orderId: fields.orderId ?? null,
      receipt: fields.receipt === undefined ? null : JSON.stringify(fields.receipt),
    },
  );
  if (res.changes !== 1) throw new InvoiceError(`invoice ${id} is not ${from}`);
  return (await getInvoice(db, id))!;
}
