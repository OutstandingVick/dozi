import { NextResponse } from "next/server";
import { isHex } from "viem";
import { markRevoked } from "@/lib/dozi/altanaStore";

/** POST /api/altana/revoked { revokeTx }: the owner revoked the session; the agent stops signing. */
export async function POST(req: Request) {
  const body = (await req.json().catch(() => ({}))) as { revokeTx?: string };
  try {
    return NextResponse.json({ session: markRevoked(body.revokeTx && isHex(body.revokeTx) ? body.revokeTx : undefined) });
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : String(e) }, { status: 400 });
  }
}
