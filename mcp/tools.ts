import { z } from "zod";
import type { Db } from "../lib/dozi/store/db";
import { formatUnits } from "viem";
import { logEvent } from "../lib/dozi/store/db";
import { createInvoice, InvoiceError } from "../lib/dozi/store/invoices";
import { listProducts, type Product } from "../lib/dozi/store/products";
import { naira, usd } from "../lib/dozi/format";
import { orderViews, type OrderView } from "../lib/dozi/orders";

/**
 * Dozi's MCP tools. Every tool here requests or inspects; none signs, sends a transaction,
 * approves a held order, adds a payee or moves funds. Owner-signed actions return an /owner link.
 */
export type McpDeps = {
  db: () => Promise<Db>;
  /** Public origin used for pay, receipt and owner links, e.g. https://dozipay.vercel.app */
  baseUrl: string;
  /** DoziClaims v1 address, so claim links for v1 orders carry ?v=1. */
  v1Address?: string;
};

export type ToolDef<S extends z.ZodRawShape = z.ZodRawShape> = {
  name: string;
  title: string;
  description: string;
  input: S;
  /** MCP hints for clients. Only create_invoice writes, and it only adds an invoice row. */
  annotations?: { readOnlyHint?: boolean; destructiveHint?: boolean; idempotentHint?: boolean; openWorldHint?: boolean };
  run(deps: McpDeps, args: z.infer<z.ZodObject<S>>): Promise<Record<string, unknown>>;
};

export class ToolError extends Error {}

const READ = { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false };
/** Drop control characters (except newlines and tabs) from free text before it is stored. */
export const cleanText = (s: string) => s.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F\u202A-\u202E\u2066-\u2069]/g, "");
const def = <S extends z.ZodRawShape>(t: ToolDef<S>) => ({ annotations: READ, ...t }) as unknown as ToolDef;
const ORDER_ID = z.string().trim().regex(/^inv_[0-9a-f]{6,32}$/, "order ids look like inv_1a2b3c4d5e6f");

/** Owner-safe order summary: no wallet addresses, no raw rows. */
export function summarizeOrder(o: OrderView, baseUrl: string, names?: Map<string, string>) {
  return {
    orderId: o.id,
    customerName: names?.get(o.id) ?? null,
    product: o.product,
    status: o.status,
    amountUsdt: o.amountUsdt,
    rate: o.rate,
    cngnTotal: o.cngnTotal,
    summary: `${usd(o.amountUsdt)} in${o.cngnTotal ? `, ${naira(o.cngnTotal)} to suppliers` : ""} · ${o.status}`,
    createdAt: o.createdAt,
    updatedAt: o.updatedAt,
    suppliers: o.claims.map((c) => ({ label: c.label ?? "supplier", ngn: c.amount, claimUrl: `${baseUrl}${c.path}` })),
    receiptUrl: o.status === "settled" ? `${baseUrl}/r/${o.id}` : null,
  };
}

/** The order id inside a Dozi pay or receipt link, e.g. https://…/pay/inv_1a2b3c or …/r/inv_1a2b3c. */
export function orderIdFromLink(link: string): string | undefined {
  return /\/(?:pay|r)\/(inv_[0-9a-f]{6,32})(?:[/?#]|$)/.exec(link)?.[1];
}

/** Customer names given to create_invoice, keyed by invoice id (stored on the invoice.created event). */
export async function customerNames(db: Db): Promise<Map<string, string>> {
  const rows = await db.all<{ invoice_id: string; data: string }>("SELECT invoice_id, data FROM events WHERE kind = 'invoice.created' AND data IS NOT NULL");
  const out = new Map<string, string>();
  for (const r of rows) {
    try {
      const name = (JSON.parse(r.data) as { customerName?: unknown }).customerName;
      if (typeof name === "string") out.set(r.invoice_id, name);
    } catch {
      /* not JSON: ignore */
    }
  }
  return out;
}

async function findOrder(deps: McpDeps, id: string): Promise<OrderView> {
  const o = (await orderViews(await deps.db(), deps.v1Address)).find((x) => x.id === id);
  if (!o) throw new ToolError(`no order ${id}`);
  return o;
}

export const listProductsTool = def({
  name: "list_products",
  title: "List products",
  description: "Products the shop sells, with price in USD₮ and how much each supplier gets in naira.",
  input: {},
  async run(deps) {
    const products = await listProducts(await deps.db());
    return {
      products: products.map((p) => ({
        id: p.id,
        name: p.name,
        priceUsdt: p.priceUsdt,
        supplierShares: p.costSheet.map((l) => ({ label: l.payeeLabel, ngn: l.ngnAmount, display: naira(l.ngnAmount) })),
      })),
    };
  },
});

export const getOrderTool = def({
  name: "get_order",
  title: "Get an order",
  description: "Look up an order by id or by its pay/receipt link. Returns its status, USD₮ received, rate, each supplier's naira share and claim link, and the receipt link once settled.",
  input: { orderId: ORDER_ID.optional(), invoiceId: ORDER_ID.optional(), link: z.string().trim().max(300).optional() },
  async run(deps, a) {
    const id = a.orderId ?? a.invoiceId ?? (a.link ? orderIdFromLink(a.link) : undefined);
    if (!id) throw new ToolError("pass orderId, invoiceId or a Dozi pay/receipt link");
    return { order: summarizeOrder(await findOrder(deps, id), deps.baseUrl, await customerNames(await deps.db())) };
  },
});

const STATUS = z.enum(["open", "paid", "held", "settled", "rejected", "failed"]);

export const listOrdersTool = def({
  name: "list_orders",
  title: "List orders",
  description: "Recent orders, newest first. Optionally filter by status or by a start date (YYYY-MM-DD).",
  input: {
    status: STATUS.optional(),
    since: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "use YYYY-MM-DD").optional(),
    limit: z.number().int().min(1).max(50).default(10),
  },
  async run(deps, a) {
    const db = await deps.db();
    const [all, names] = await Promise.all([orderViews(db, deps.v1Address), customerNames(db)]);
    const rows = all.filter((o) => (!a.status || o.status === a.status) && (!a.since || o.createdAt.slice(0, 10) >= a.since)).slice(0, a.limit ?? 10);
    const counts: Record<string, number> = {};
    for (const o of all) counts[o.status] = (counts[o.status] ?? 0) + 1;
    return { total: all.length, counts, orders: rows.map((o) => summarizeOrder(o, deps.baseUrl, names)) };
  },
});

/** Match a product by id or by name (exact, then partial), refusing ambiguous names. */
export function resolveProduct(products: Product[], ref: { productId?: string; productName?: string }): Product {
  if (ref.productId) {
    const p = products.find((x) => x.id === ref.productId);
    if (!p) throw new ToolError(`no product with id ${ref.productId}`);
    return p;
  }
  const q = ref.productName?.trim().toLowerCase();
  if (!q) throw new ToolError("pass productId or productName");
  const exact = products.filter((p) => p.name.toLowerCase() === q);
  const hits = exact.length ? exact : products.filter((p) => p.name.toLowerCase().includes(q));
  if (hits.length === 1) return hits[0];
  if (!hits.length) throw new ToolError(`no product matches "${ref.productName}"; call list_products`);
  throw new ToolError(`"${ref.productName}" matches ${hits.map((p) => p.name).join(", ")}; pass productId`);
}

export const createInvoiceTool = def({
  name: "create_invoice",
  title: "Create an invoice",
  annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: false },
  description:
    "Bill a customer for a product and get a pay link. Only creates the invoice; Dozi pays suppliers after the customer pays and every guard passes. The note is customer text and is checked later like any order.",
  input: {
    productId: z.string().trim().min(1).max(80).optional(),
    productName: z.string().trim().min(1).max(120).optional(),
    customerName: z.string().trim().min(1).max(80).optional(),
    note: z.string().max(2000).optional(),
  },
  async run(deps, a) {
    const db = await deps.db();
    const product = resolveProduct(await listProducts(db), a);
    try {
      const inv = await createInvoice(db, product.id, cleanText(a.note ?? ""));
      const amountUsdt = formatUnits(inv.amountAtomic, 6);
      await logEvent(db, inv.id, "invoice.created", `invoice for ${product.id} at ${amountUsdt} USD₮ (via MCP)`, a.customerName ? { customerName: cleanText(a.customerName) } : undefined);
      return { invoiceId: inv.id, product: product.name, amountUsdt, payUrl: `${deps.baseUrl}/pay/${inv.id}`, expiresAt: null, expiryNote: "Open until paid; send the exact amount shown." };
    } catch (e) {
      if (e instanceof InvoiceError) throw new ToolError(e.message);
      throw e;
    }
  },
});

export const listHeldOrdersTool = def({
  name: "list_held_orders",
  title: "List held orders",
  description: "Orders Dozi paused for the owner, with the plain-English reason and a link to approve or reject in the owner dashboard (approval needs the owner's wallet signature).",
  input: {},
  async run(deps) {
    const held = (await orderViews(await deps.db(), deps.v1Address)).filter((o) => o.status === "held");
    return {
      held: held.map((o) => ({
        orderId: o.id,
        product: o.product,
        amountUsdt: o.amountUsdt,
        reason: o.explanation ?? (o.reasons.join("; ") || "held for review"),
        reasons: o.reasons,
        reviewUrl: `${deps.baseUrl}/owner#held`,
      })),
      howToDecide: "Open reviewUrl and approve or reject with the owner wallet. This chat cannot approve orders.",
    };
  },
});

const STEP: Record<string, string> = {
  "invoice.created": "Invoice created",
  "invoice.paid": "Customer paid",
  "order.paid": "Payment matched",
  "note.flagged": "Customer note flagged",
  "note.waived": "Note check waived",
  "guard.passed": "Safety check passed",
  "rate.checked": "Rate checked against the market",
  "rate.reference_fallback": "Rate reference fallback",
  "rate.requote": "Re-quoted the rate",
  "order.quoted": "Quoted USD₮ to naira",
  "order.held": "Held for the owner",
  "owner.approved": "Owner approved",
  "order.rejected": "Owner rejected",
  "order.ready": "Ready to pay suppliers",
  "order.converted": "Converted to cNGN",
  "order.settled": "Suppliers' claims created",
  "order.failed": "Step failed",
  "order.retry": "Retried",
  "order.resumed": "Resumed",
  "order.resume_blocked": "Resume blocked",
  "notify.failed": "Supplier notification failed",
};

const VERDICT: Record<OrderView["status"], string> = {
  open: "Waiting for the customer to pay the exact amount.",
  paid: "Paid; Dozi is running its checks.",
  held: "Held: a check did not pass, so nothing was paid out. The owner decides in /owner.",
  settled: "Settled: every check passed and each supplier's naira claim was created.",
  rejected: "Rejected by the owner; no supplier was paid.",
  failed: "A step failed before payout; it can be resumed.",
};

export const explainOrderTool = def({
  name: "explain_order",
  title: "Explain an order",
  description: "Why an order settled or was held: its decision log in plain English.",
  input: { orderId: ORDER_ID },
  async run(deps, a) {
    const o = await findOrder(deps, a.orderId);
    return {
      orderId: o.id,
      status: o.status,
      verdict: VERDICT[o.status],
      heldBecause: o.status === "held" ? o.reasons : undefined,
      steps: o.timeline.map((t) => ({ at: t.at, step: STEP[t.kind] ?? t.kind, detail: t.reason })),
    };
  },
});

export const SAFEGUARDS = {
  guarantee: "Dozi can't pay a stranger: payouts only go to suppliers the owner allowlisted on the DoziClaims contract, which enforces it on-chain.",
  checks: [
    { name: "Exact-amount match", what: "Each invoice has a unique USD₮ amount, so a payment maps to exactly one order." },
    { name: "Customer note check", what: "Notes with payment instructions or addresses are flagged and the order is held; addresses in notes are never paid." },
    { name: "Cost sheet", what: "Suppliers and naira amounts come only from the product's cost sheet, never from the customer or the chat." },
    { name: "Market rate", what: "The USD₮→naira rate must be within the limit of the live market reference, or the order is held." },
    { name: "Funds cover", what: "The payment must cover the conversion before anything is swapped." },
    { name: "Allowlisted payees", what: "Every payee must be on the DoziClaims allowlist." },
    { name: "Paid once", what: "DoziClaims records each order id, so an order can never pay twice." },
  ],
  aiChat: "This chat can create invoices and read orders. It cannot sign, send transactions, approve held orders, add suppliers or move money. Those need the owner's wallet in /owner.",
};

export const getSafeguardsTool = def({
  name: "get_safeguards",
  title: "Dozi's safeguards",
  description: "What Dozi checks before paying anyone, and what this chat integration can and cannot do.",
  input: {},
  async run() {
    return SAFEGUARDS;
  },
});

export const TOOLS: ToolDef[] = [listProductsTool, getOrderTool, listOrdersTool, createInvoiceTool, listHeldOrdersTool, explainOrderTool, getSafeguardsTool];
