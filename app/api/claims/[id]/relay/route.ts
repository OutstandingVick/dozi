import { NextResponse } from "next/server";
import { z } from "zod";
import type { Hex } from "viem";
import { activeClaims } from "@/lib/dozi/deployments";
import { relayClaim, RelayError } from "@/lib/dozi/relay";
import { liveRelayDeps } from "@/lib/dozi/relayLive";
import { serverDb } from "@/lib/dozi/server";

const body = z.object({ deadline: z.string().regex(/^\d+$/), signature: z.string().regex(/^0x[0-9a-fA-F]+$/) });

/** POST /api/claims/:id/relay { deadline, signature }: submit a maker's signed claim, gas paid by Dozi. */
export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  if (!/^\d+$/.test(id)) return NextResponse.json({ error: "bad claim id" }, { status: 400 });
  const parsed = body.safeParse(await req.json().catch(() => ({})));
  if (!parsed.success) return NextResponse.json({ error: "bad request" }, { status: 400 });
  const active = activeClaims();
  if (active.version !== 2) return NextResponse.json({ error: "gasless claims need DoziClaims v2" }, { status: 501 });
  try {
    const res = await relayClaim(liveRelayDeps(await serverDb(), active.address), {
      claimId: BigInt(id),
      deadline: BigInt(parsed.data.deadline),
      signature: parsed.data.signature as Hex,
    });
    return NextResponse.json({ ...res, amount: res.amount.toString() });
  } catch (e) {
    if (e instanceof RelayError) return NextResponse.json({ error: e.message }, { status: e.status });
    return NextResponse.json({ error: e instanceof Error ? e.message.split("\n")[0] : String(e) }, { status: 500 });
  }
}
