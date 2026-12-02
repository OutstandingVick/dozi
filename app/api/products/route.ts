import { connection, NextResponse } from "next/server";
import { z } from "zod";
import type { Hex } from "viem";
import { activeClaims } from "@/lib/dozi/deployments";
import { OwnerAuthError, requireOwner } from "@/lib/dozi/ownerAuth";
import { serverDb } from "@/lib/dozi/server";
import { createProduct, listProducts, updateProduct } from "@/lib/dozi/store/products";

/** GET /api/products: products with their cost sheets. */
export async function GET() {
  await connection();
  return NextResponse.json({ products: await listProducts(await serverDb()) });
}

const line = z.object({ payeeLabel: z.string().min(1), payeeAddress: z.string(), ngnAmount: z.string() });
const product = z.object({ id: z.string().optional(), name: z.string().min(1), priceUsdt: z.string(), costSheet: z.array(line).min(1) });
const body = z.object({ product, issuedAt: z.number(), signature: z.string().regex(/^0x[0-9a-fA-F]+$/) });

/** POST /api/products { product, issuedAt, signature }: create or update (owner-signed). */
export async function POST(req: Request) {
  const parsed = body.safeParse(await req.json().catch(() => ({})));
  if (!parsed.success) return NextResponse.json({ error: parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; ") }, { status: 400 });
  const { product: p, issuedAt, signature } = parsed.data;
  try {
    await requireOwner({ owner: activeClaims().owner, action: "saveProduct", payload: p, issuedAt, signature: signature as Hex });
    const db = await serverDb();
    const saved = p.id ? await updateProduct(db, p.id, p as never) : await createProduct(db, p as never);
    return NextResponse.json({ product: saved });
  } catch (e) {
    if (e instanceof OwnerAuthError) return NextResponse.json({ error: e.message }, { status: e.status });
    return NextResponse.json({ error: e instanceof Error ? e.message.split("\n")[0] : String(e) }, { status: 400 });
  }
}
