import { connection, NextResponse } from "next/server";
import { formatUnits, getAddress } from "viem";
import deployment from "@/deployments/42220.json";
import { mandateFromEnv, mandateJson } from "@/lib/dozi/altanaMandate";
import { readSessionRecord, sessionKeyInfo } from "@/lib/dozi/altanaStore";
import { serverDb } from "@/lib/dozi/server";

/** GET /api/altana: Dozi's session key (public half), the mandate to grant, and the current session. */
export async function GET() {
  await connection();
  const claims = getAddress(deployment.address);
  let spentTodayUsdt = "0";
  try {
    const today = new Date().toISOString().slice(0, 10);
    const rows = await (await serverDb()).all<{ data: string }>("SELECT data FROM events WHERE kind = 'order.converted' AND created_at >= ?", [today]);
    spentTodayUsdt = formatUnits(rows.reduce((s, r) => s + BigInt(JSON.parse(r.data).usdtIn ?? 0), 0n), 6);
  } catch {
    // no local store (e.g. on Vercel)
  }
  return NextResponse.json({
    sessionKey: sessionKeyInfo() ?? null,
    mandate: mandateJson(mandateFromEnv(claims, process.env)),
    session: readSessionRecord() ?? null,
    spentTodayUsdt,
  });
}
