import { NextResponse } from "next/server";
import { z } from "zod";
import { formatUnits } from "viem";
import { agentAddress, serverDb } from "@/lib/dozi/server";
import { createInvoice, InvoiceError } from "@/lib/dozi/store/invoices";
import { logEvent } from "@/lib/dozi/store/db";

const body = z.object({
  productId: z.string().min(1),
  note: z.string().max(2000).default(""),
});

/** POST /api/invoices { productId, note? } -> { id, amountUsdt, amountAtomic, payTo, payUrl } */
export async function POST(req: Request) {
  const parsed = body.safeParse(await req.json().catch(() => ({})));
  if (!parsed.success) return NextResponse.json({ error: parsed.error.issues.map((i) => i.message) }, { status: 400 });
  try {
    const db = await serverDb();
    const inv = await createInvoice(db, parsed.data.productId, parsed.data.note);
    await logEvent(db, inv.id, "invoice.created", `invoice for ${inv.productId} at ${formatUnits(inv.amountAtomic, 6)} USD₮`);
    const origin = new URL(req.url).origin;
    return NextResponse.json(
      {
        id: inv.id,
        amountUsdt: formatUnits(inv.amountAtomic, 6),
        amountAtomic: inv.amountAtomic.toString(),
        payTo: agentAddress(),
        payUrl: `${origin}/pay/${inv.id}`,
      },
      { status: 201 },
    );
  } catch (e) {
    if (e instanceof InvoiceError) return NextResponse.json({ error: e.message }, { status: 400 });
    throw e;
  }
}
