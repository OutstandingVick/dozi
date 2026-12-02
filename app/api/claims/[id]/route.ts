import { connection, NextResponse } from "next/server";
import { activeClaims, V1 } from "@/lib/dozi/deployments";
import { claimInfo } from "@/lib/dozi/claimInfo";
import { serverDb } from "@/lib/dozi/server";

/** GET /api/claims/:id[?v=1]: a claim with its order context. Public, read-only. */
export async function GET(req: Request, ctx: { params: Promise<{ id: string }> }) {
  await connection();
  const { id } = await ctx.params;
  if (!/^\d+$/.test(id) || id === "0") return NextResponse.json({ error: "bad claim id" }, { status: 400 });
  const legacy = new URL(req.url).searchParams.get("v") === "1";
  const active = activeClaims();
  const target = legacy ? { address: V1.address, version: 1 as const } : { address: active.address, version: active.version };
  const db = await serverDb().catch(() => undefined);
  const info = await claimInfo(db, target.address, target.version, BigInt(id), process.env.RPC_URL);
  if (!info) return NextResponse.json({ error: "no such claim" }, { status: 404 });
  return NextResponse.json(info);
}
