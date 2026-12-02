import { formatUnits } from "viem";
import { eventsFor, type Db } from "./store/db";
import { listInvoices, type Invoice } from "./store/invoices";
import { listProducts } from "./store/products";
import { payeeLabels } from "./store/invites";

export type OrderView = {
  id: string;
  product: string;
  status: Invoice["status"];
  amountUsdt: string;
  note: string;
  payer: string | null;
  payTxHash: string | null;
  createdAt: string;
  updatedAt: string;
  rate: string | null;
  cngnTotal: string | null;
  explanation: string | null;
  reasons: string[];
  transactions: { label: string; hash: string; url: string; tagged: boolean | null; expectRevert?: boolean }[];
  /** One claim per maker, with the path they open to claim it. */
  claims: { claimId: string; payee: string; amount: string; path: string; label: string | null; phone: string | null; version: 1 | 2 }[];
  timeline: { at: string; kind: string; reason: string }[];
};

type ReceiptLike = {
  conversion?: { rate?: string };
  totalCngn?: string;
  payees?: { address: string; amount: string; claimId: string }[];
  claimsContract?: string;
  transactions?: { label: string; hash: string; url: string; expectRevert?: boolean; tagCheck?: { ok: boolean } }[];
};

/** Owner-facing view of every invoice, newest first. */
export async function orderViews(db: Db, v1Address?: string): Promise<OrderView[]> {
  const products = new Map((await listProducts(db)).map((p) => [p.id, p.name]));
  const labels = await payeeLabels(db);
  const invoices = await listInvoices(db);
  return Promise.all(invoices.map(async (inv) => {
    const events = await eventsFor(db, inv.id);
    const held = events.filter((e) => e.kind === "order.held").at(-1);
    const heldData = held?.data ? (JSON.parse(held.data) as { reasons?: string[]; explanation?: string }) : undefined;
    const quoted = events.filter((e) => e.kind === "order.quoted").at(-1);
    const r = (inv.receipt ?? undefined) as ReceiptLike | undefined;
    return {
      id: inv.id,
      product: products.get(inv.productId) ?? inv.productId,
      status: inv.status,
      amountUsdt: formatUnits(inv.amountAtomic, 6),
      note: inv.customerNote,
      payer: inv.payer,
      payTxHash: inv.payTxHash,
      createdAt: inv.createdAt,
      updatedAt: inv.updatedAt,
      rate: r?.conversion?.rate ?? (quoted?.data ? (JSON.parse(quoted.data) as { rate?: string }).rate ?? null : null),
      cngnTotal: r?.totalCngn ?? null,
      explanation: inv.status === "held" ? heldData?.explanation ?? null : null,
      reasons: inv.status === "held" ? heldData?.reasons ?? [] : [],
      transactions: (r?.transactions ?? []).map((t) => ({ label: t.label, hash: t.hash, url: t.url, tagged: t.tagCheck ? t.tagCheck.ok : null, expectRevert: t.expectRevert })),
      claims: (r?.payees ?? []).map((p) => {
        const v1 = !!v1Address && r?.claimsContract?.toLowerCase() === v1Address.toLowerCase();
        const who = labels.get(p.address.toLowerCase());
        return { claimId: p.claimId, payee: p.address, amount: p.amount, path: `/claim/${p.claimId}${v1 ? "?v=1" : ""}`, label: who?.label ?? null, phone: who?.phone ?? null, version: v1 ? (1 as const) : (2 as const) };
      }),
      timeline: events.map((e) => ({ at: e.created_at, kind: e.kind, reason: e.reason })),
    };
  }));
}
