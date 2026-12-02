import { NextResponse } from "next/server";
import { z } from "zod";
import { createPublicClient, http } from "viem";
import { celo } from "viem/chains";
import { doziClaimsAbi } from "@/lib/dozi/abi/doziClaims";
import { activeClaims } from "@/lib/dozi/deployments";
import { serverDb } from "@/lib/dozi/server";
import { getInvite, InviteError, markInviteAdded } from "@/lib/dozi/store/invites";

const body = z.object({ txHash: z.string().regex(/^0x[0-9a-fA-F]{64}$/) });

/**
 * POST /api/invites/:id/added { txHash }: mark a ready invite as added. Trusts the chain, not the
 * caller: the maker's address must actually be on the active contract's allowlist.
 */
export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const parsed = body.safeParse(await req.json().catch(() => ({})));
  if (!parsed.success) return NextResponse.json({ error: "bad request" }, { status: 400 });
  const db = await serverDb();
  const inv = await getInvite(db, id);
  if (!inv?.address) return NextResponse.json({ error: "invite is not ready" }, { status: 409 });
  const client = createPublicClient({ chain: celo, transport: http(process.env.RPC_URL) });
  let listed = false;
  for (let i = 0; i < 8 && !listed; i++) {
    listed = await client.readContract({ address: activeClaims().address, abi: doziClaimsAbi, functionName: "isPayee", args: [inv.address] }).catch(() => false);
    if (!listed) await new Promise((r) => setTimeout(r, 1_500)); // RPC nodes lag a block
  }
  if (!listed) return NextResponse.json({ error: "the address is not on the payee list yet" }, { status: 409 });
  try {
    return NextResponse.json({ invite: await markInviteAdded(db, id, parsed.data.txHash) });
  } catch (e) {
    if (e instanceof InviteError) return NextResponse.json({ error: e.message }, { status: e.status });
    throw e;
  }
}
