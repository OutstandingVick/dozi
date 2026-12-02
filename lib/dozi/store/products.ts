import { randomUUID } from "node:crypto";
import { z } from "zod";
import { getAddress, isAddress, type Address } from "viem";
import type { Db } from "./db";

const decimal = z.string().regex(/^\d+(\.\d+)?$/, "must be a positive decimal string");

export const costLineSchema = z.object({
  payeeLabel: z.string().min(1),
  payeeAddress: z.string().refine(isAddress, "not an address").transform((a) => getAddress(a) as Address),
  ngnAmount: decimal,
});

export type CostLine = z.infer<typeof costLineSchema>;

export type Product = { id: string; name: string; priceUsdt: string; costSheet: CostLine[]; createdAt: string };

type Row = { id: string; name: string; price_usdt: string; cost_sheet: string; created_at: string };

const fromRow = (r: Row): Product => ({
  id: r.id,
  name: r.name,
  priceUsdt: r.price_usdt,
  costSheet: z.array(costLineSchema).parse(JSON.parse(r.cost_sheet)),
  createdAt: r.created_at,
});

export async function createProduct(db: Db, input: { id?: string; name: string; priceUsdt: string; costSheet: CostLine[] }): Promise<Product> {
  const costSheet = z.array(costLineSchema).min(1).parse(input.costSheet);
  const labels = new Set(costSheet.map((l) => l.payeeLabel));
  if (labels.size !== costSheet.length) throw new Error("cost sheet has duplicate payee labels");
  const priceUsdt = decimal.parse(input.priceUsdt);
  const id = input.id ?? randomUUID();
  await db.run("INSERT INTO products (id, name, price_usdt, cost_sheet) VALUES (?, ?, ?, ?)", [id, input.name, priceUsdt, JSON.stringify(costSheet)]);
  return (await getProduct(db, id))!;
}

export async function getProduct(db: Db, id: string): Promise<Product | undefined> {
  const r = await db.get<Row>("SELECT * FROM products WHERE id = ?", [id]);
  return r && fromRow(r);
}

export async function listProducts(db: Db): Promise<Product[]> {
  return (await db.all<Row>("SELECT * FROM products ORDER BY created_at")).map(fromRow);
}

/** Update a product's name, price or cost sheet. Existing invoices keep their amounts. */
export async function updateProduct(db: Db, id: string, input: { name: string; priceUsdt: string; costSheet: CostLine[] }): Promise<Product> {
  const costSheet = z.array(costLineSchema).min(1).parse(input.costSheet);
  if (new Set(costSheet.map((l) => l.payeeLabel)).size !== costSheet.length) throw new Error("cost sheet has duplicate payee labels");
  const priceUsdt = decimal.parse(input.priceUsdt);
  if (!input.name.trim()) throw new Error("name is required");
  const res = await db.run("UPDATE products SET name = ?, price_usdt = ?, cost_sheet = ? WHERE id = ?", [input.name.trim(), priceUsdt, JSON.stringify(costSheet), id]);
  if (res.changes !== 1) throw new Error(`unknown product ${id}`);
  return (await getProduct(db, id))!;
}
