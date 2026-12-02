import { NextResponse } from "next/server";
import { z } from "zod";
import type { Hex } from "viem";
import { logEvent } from "@/lib/dozi/store/db";
import { acceptInvite, InviteError } from "@/lib/dozi/store/invites";
import { serverDb } from "@/lib/dozi/server";

const body = z.object({ address: z.string(), signature: z.string().regex(/^0x[0-9a-fA-F]+$/) });

/** POST /api/invites/:id/accept { address, signature }: the maker joined with their embedded wallet. */
export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const parsed = body.safeParse(await req.json().catch(() => ({})));
  if (!parsed.success) return NextResponse.json({ error: "bad request" }, { status: 400 });
  try {
    const db = await serverDb();
    const inv = await acceptInvite(db, id, parsed.data.address, parsed.data.signature as Hex);
    await logEvent(db, null, "invite.ready", `${inv.label} (${inv.role}) joined as ${inv.address}`, { invite: inv.id });
    return NextResponse.json({ status: inv.status, address: inv.address });
  } catch (e) {
    if (e instanceof InviteError) return NextResponse.json({ error: e.message }, { status: e.status });
    throw e;
  }
}
