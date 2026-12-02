import { connection, NextResponse } from "next/server";
import { z } from "zod";
import type { Hex } from "viem";
import { activeClaims } from "@/lib/dozi/deployments";
import { OwnerAuthError, requireOwner } from "@/lib/dozi/ownerAuth";
import { serverDb } from "@/lib/dozi/server";
import { createInvite, InviteError, listInvites } from "@/lib/dozi/store/invites";

/** GET /api/invites: all invites (labels, roles, status, addresses). */
export async function GET() {
  await connection();
  return NextResponse.json({ invites: await listInvites(await serverDb()) });
}

const body = z.object({ label: z.string(), role: z.string(), phone: z.string().optional(), issuedAt: z.number(), signature: z.string().regex(/^0x[0-9a-fA-F]+$/) });

/** POST /api/invites { label, role, issuedAt, signature }: owner creates an invite (owner-signed). */
export async function POST(req: Request) {
  const parsed = body.safeParse(await req.json().catch(() => ({})));
  if (!parsed.success) return NextResponse.json({ error: "bad request" }, { status: 400 });
  const { label, role, phone, issuedAt, signature } = parsed.data;
  try {
    await requireOwner({ owner: activeClaims().owner, action: "createInvite", payload: { label, role, phone: phone ?? "" }, issuedAt, signature: signature as Hex });
    const inv = await createInvite(await serverDb(), label, role, phone);
    return NextResponse.json({ invite: inv, joinPath: `/join/${inv.id}` }, { status: 201 });
  } catch (e) {
    if (e instanceof OwnerAuthError || e instanceof InviteError) return NextResponse.json({ error: e.message }, { status: e.status });
    throw e;
  }
}
