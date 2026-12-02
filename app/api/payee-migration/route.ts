import { connection, NextResponse } from "next/server";
import { activeClaims, V1 } from "@/lib/dozi/deployments";
import { createDoziPublicClient } from "@/lib/dozi/clients";
import { payeeMigrationPlan } from "@/lib/dozi/payeeMigration";

/** GET /api/payee-migration: v1 payees that still need adding on the active (v2) contract. Read-only. */
export async function GET() {
  await connection();
  const active = activeClaims();
  if (active.version !== 2) return NextResponse.json({ v1Payees: [], missing: [], active: active.address });
  const client = createDoziPublicClient({ CHAIN_ID: 42220 } as never);
  const plan = await payeeMigrationPlan(client, { address: V1.address, fromBlock: V1.block }, active.address);
  return NextResponse.json({ ...plan, active: active.address });
}
