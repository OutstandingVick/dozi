import { connection, NextResponse } from "next/server";
import { orderViews } from "@/lib/dozi/orders";
import { serverDb } from "@/lib/dozi/server";
import { V1 } from "@/lib/dozi/deployments";

/** GET /api/orders: every invoice with status, amounts, rate, receipt links and held reasons. */
export async function GET() {
  await connection(); // always read the live store; never prerender
  try {
    return NextResponse.json({ orders: await orderViews(await serverDb(), V1.address) });
  } catch (e) {
    // On Vercel there is no local SQLite store.
    return NextResponse.json({ orders: [], unavailable: e instanceof Error ? e.message : String(e) }, { status: 503 });
  }
}
