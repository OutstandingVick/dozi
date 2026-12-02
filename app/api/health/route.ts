import { connection, NextResponse } from "next/server";
import { deployStatus } from "@/lib/dozi/deployCheck";
import { activeClaims } from "@/lib/dozi/deployments";
import { storeTarget } from "@/lib/dozi/store/db";

/** GET /api/health: which features are configured. Never returns a value, only set/not set. */
export async function GET() {
  await connection();
  const status = deployStatus();
  const store = storeTarget();
  let storeOk = false;
  try {
    const { serverDb } = await import("@/lib/dozi/server");
    await (await serverDb()).get("SELECT 1");
    storeOk = true;
  } catch {
    storeOk = false;
  }
  const active = activeClaims();
  return NextResponse.json({
    ...status,
    store: { hosted: store.hosted, reachable: storeOk },
    claims: { address: active.address, version: active.version },
    vercel: !!process.env.VERCEL,
  });
}
