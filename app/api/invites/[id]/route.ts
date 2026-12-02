import { connection, NextResponse } from "next/server";
import { serverDb } from "@/lib/dozi/server";
import { getInvite } from "@/lib/dozi/store/invites";

/** GET /api/invites/:id: what the maker sees on /join (label, role, status). Public. */
export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  await connection();
  const { id } = await ctx.params;
  const inv = await getInvite(await serverDb(), id);
  if (!inv) return NextResponse.json({ error: "invite not found" }, { status: 404 });
  return NextResponse.json({ id: inv.id, label: inv.label, role: inv.role, status: inv.status, address: inv.address });
}
