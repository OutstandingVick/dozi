import { connection, NextResponse } from "next/server";
import { fxApiSource, liveReferenceRate, textilePreviewSource } from "@/lib/dozi/rates";
import { createTextileClient } from "@/lib/dozi/textile";

const reference = liveReferenceRate({
  sources: [fxApiSource(), textilePreviewSource(createTextileClient(), 42220, { usdt: 6, cngn: 6 })],
  fallback: process.env.REFERENCE_NGN_PER_USDT,
});

/** GET /api/rate?ngn=1460: live USD₮→NGN reference (read-only preview quotes, 60 s cache). */
export async function GET(req: Request) {
  await connection();
  const ngn = Number(new URL(req.url).searchParams.get("ngn") ?? "1000");
  const size = BigInt(Math.round((Number.isFinite(ngn) && ngn > 0 ? ngn : 1000) * 1e6));
  try {
    const ref = await reference.reference(size);
    if (!ref) return NextResponse.json({ error: "no rate source answered" }, { status: 503 });
    return NextResponse.json({ ngnPerUsdt: ref.ngnPerUsdt, sources: ref.sources, failed: ref.failed, fallback: ref.fallback, at: ref.at });
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : String(e) }, { status: 503 });
  }
}
