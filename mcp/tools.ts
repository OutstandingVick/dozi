import { z } from "zod";
import type { Db } from "../lib/dozi/store/db";
import { formatUnits } from "viem";
import { logEvent } from "../lib/dozi/store/db";
import { createInvoice, InvoiceError } from "../lib/dozi/store/invoices";
import { listProducts, type Product } from "../lib/dozi/store/products";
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
  run(deps: McpDeps, args: z.infer<z.ZodObject<S>>): Promise<Record<string, unknown>>;
};

export class ToolError extends Error {}

const def = <S extends z.ZodRawShape>(t: ToolDef<S>) => t as unknown as ToolDef;
const ORDER_ID = z.string().trim().regex(/^inv_[0-9a-f]{6,32}$/, "order ids look like inv_1a2b3c4d5e6f");

/** Owner-safe order summary: no wallet addresses, no raw rows. */
export function summarizeOrder(o: OrderView, baseUrl: string) {
  return {
    orderId: o.id,
    product: o.product,
    status: o.status,
    amountUsdt: o.amountUsdt,
    rate: o.rate,
    cngnTotal: o.cngnTotal,
    createdAt: o.createdAt,
    updatedAt: o.updatedAt,
    suppliers: o.claims.map((c) => ({ label: c.label ?? "supplier", ngn: c.amount, claimUrl: `${baseUrl}${c.path}` })),
    receiptUrl: o.status === "settled" ? `${baseUrl}/r/${o.id}` : null,
  };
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
        supplierShares: p.costSheet.map((l) => ({ label: l.payeeLabel, ngn: l.ngnAmount })),
      })),
    };
  },
});

export const getOrderTool = def({
  name: "get_order",
  title: "Get an order",
  description: "One order's status, USD₮ received, rate, each supplier's naira share and claim link, and the receipt link once settled.",
  input: { orderId: ORDER_ID.optional(), invoiceId: ORDER_ID.optional() },
  async run(deps, a) {
    const id = a.orderId ?? a.invoiceId;
    if (!id) throw new ToolError("pass orderId or invoiceId");
    return { order: summarizeOrder(await findOrder(deps, id), deps.baseUrl) };
  },
});

const STATUS = z.enum(["open", "paid", "held", "settled", "rejected", "failed"]);

export const listOrdersTool = def({
  name: "list_orders",
  title: "List orders",
  description: "Recent orders, newest first. Optionally filter by status.",
  input: { status: STATUS.optional(), limit: z.number().int().min(1).max(50).default(10) },
  async run(deps, a) {
    const all = await orderViews(await deps.db(), deps.v1Address);
    const rows = all.filter((o) => !a.status || o.status === a.status).slice(0, a.limit ?? 10);
    return { orders: rows.map((o) => summarizeOrder(o, deps.baseUrl)) };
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
      const inv = await createInvoice(db, product.id, a.note ?? "");
      const amountUsdt = formatUnits(inv.amountAtomic, 6);
      await logEvent(db, inv.id, "invoice.created", `invoice for ${product.id} at ${amountUsdt} USD₮ (via MCP)`, a.customerName ? { customerName: a.customerName } : undefined);
      return { invoiceId: inv.id, product: product.name, amountUsdt, payUrl: `${deps.baseUrl}/pay/${inv.id}`, expiresAt: null, expiryNote: "Open until paid; send the exact amount shown." };
    } catch (e) {
      if (e instanceof InvoiceError) throw new ToolError(e.message);
      throw e;
    }
  },
});

export const TOOLS: ToolDef[] = [listProductsTool, getOrderTool, listOrdersTool, createInvoiceTool];
