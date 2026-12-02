import { NextResponse } from "next/server";
import { z } from "zod";
import { getAddress, type Hex } from "viem";
import deployment from "@/deployments/42220.json";
import { applyDecision, DecisionError } from "@/lib/dozi/decisions";
import { serverDb } from "@/lib/dozi/server";

const body = z.object({
  decision: z.enum(["approve", "reject"]),
  issuedAt: z.number().int(),
  signature: z.string().regex(/^0x[0-9a-fA-F]+$/),
});

/** POST /api/orders/:id/decision { decision, issuedAt, signature } (signed by the DoziClaims owner). */
export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const parsed = body.safeParse(await req.json().catch(() => ({})));
  if (!parsed.success) return NextResponse.json({ error: "bad request" }, { status: 400 });
  try {
    await applyDecision(await serverDb(), { invoiceId: id, ...parsed.data, signature: parsed.data.signature as Hex, owner: getAddress(deployment.owner) });
    return NextResponse.json({ ok: true });
  } catch (e) {
    if (e instanceof DecisionError) return NextResponse.json({ error: e.message }, { status: e.status });
    throw e;
  }
}
