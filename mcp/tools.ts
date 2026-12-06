import { z } from "zod";
import type { Db } from "../lib/dozi/store/db";
import { listProducts } from "../lib/dozi/store/products";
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

export const TOOLS: ToolDef[] = [listProductsTool, getOrderTool, listOrdersTool];
