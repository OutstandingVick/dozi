import { NextResponse } from "next/server";
import { saveGrantedSession } from "@/lib/dozi/altanaStore";

/** POST /api/altana/session: store a session the owner granted in the browser (no key material). */
export async function POST(req: Request) {
  try {
    return NextResponse.json({ session: saveGrantedSession(await req.json()) });
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : String(e) }, { status: 400 });
  }
}
