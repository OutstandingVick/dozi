import { connection, NextResponse } from "next/server";
import { orderViews } from "@/lib/dozi/orders";
import { serverDb } from "@/lib/dozi/server";

/** GET /api/orders: every invoice with status, amounts, rate, receipt links and held reasons. */
export async function GET() {
  await connection(); // always read the live store; never prerender
  try {
    return NextResponse.json({ orders: orderViews(serverDb()) });
  } catch (e) {
    // On Vercel there is no local SQLite store.
    return NextResponse.json({ orders: [], unavailable: e instanceof Error ? e.message : String(e) }, { status: 503 });
  }
}
