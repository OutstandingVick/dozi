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

export function createProduct(db: Db, input: { id?: string; name: string; priceUsdt: string; costSheet: CostLine[] }): Product {
  const costSheet = z.array(costLineSchema).min(1).parse(input.costSheet);
  const labels = new Set(costSheet.map((l) => l.payeeLabel));
  if (labels.size !== costSheet.length) throw new Error("cost sheet has duplicate payee labels");
  const priceUsdt = decimal.parse(input.priceUsdt);
  const id = input.id ?? randomUUID();
  db.prepare("INSERT INTO products (id, name, price_usdt, cost_sheet) VALUES (?, ?, ?, ?)").run(id, input.name, priceUsdt, JSON.stringify(costSheet));
  return getProduct(db, id)!;
}

export function getProduct(db: Db, id: string): Product | undefined {
  const r = db.prepare("SELECT * FROM products WHERE id = ?").get(id) as Row | undefined;
  return r && fromRow(r);
}

export function listProducts(db: Db): Product[] {
  return (db.prepare("SELECT * FROM products ORDER BY created_at").all() as Row[]).map(fromRow);
}
