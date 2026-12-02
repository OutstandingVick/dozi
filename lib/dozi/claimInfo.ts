import { createPublicClient, erc20Abi, formatUnits, http, type Address } from "viem";
import { celo } from "viem/chains";
import { doziClaimsAbi } from "./abi/doziClaims";
import type { Db } from "./store/db";
import { payeeLabels } from "./store/invites";

export type ClaimInfo = {
  contract: Address;
  version: 1 | 2;
  claimId: string;
  payee: Address;
  payeeLabel: string | null;
  amount: string;
  amountAtomic: string;
  settled: boolean;
  paused: boolean;
  createdAt: number;
  orderId: string | null;
  product: string | null;
  seller: string;
  claimTx: string | null;
};

/** On-chain claim + where it came from (order, product, maker label) for the claim and receipt pages. */
export async function claimInfo(db: Db | undefined, contract: Address, version: 1 | 2, claimId: bigint, rpcUrl?: string): Promise<ClaimInfo | undefined> {
  const client = createPublicClient({ chain: celo, transport: http(rpcUrl) });
  const [[payee, createdAt, settled, , amount], paused, token] = await Promise.all([
    client.readContract({ address: contract, abi: doziClaimsAbi, functionName: "claims", args: [claimId] }),
    client.readContract({ address: contract, abi: doziClaimsAbi, functionName: "paused" }),
    client.readContract({ address: contract, abi: doziClaimsAbi, functionName: "token" }),
  ]);
  if (payee === "0x0000000000000000000000000000000000000000") return undefined;
  const decimals = await client.readContract({ address: token, abi: erc20Abi, functionName: "decimals" });

  let orderId: string | null = null;
  let product: string | null = null;
  let payeeLabel: string | null = null;
  let claimTx: string | null = null;
  if (db) {
    const row = await findClaimOrder(db, contract, claimId);
    orderId = row?.orderId ?? null;
    product = row?.product ?? null;
    payeeLabel = (await payeeLabels(db)).get(payee.toLowerCase())?.label ?? null;
    claimTx = (await db.get<{ tx_hash: string }>("SELECT tx_hash FROM relays WHERE contract = ? AND claim_id = ? AND status = 'confirmed' LIMIT 1", [contract.toLowerCase(), claimId.toString()]))?.tx_hash ?? null;
  }
  return {
    contract,
    version,
    claimId: claimId.toString(),
    payee,
    payeeLabel,
    amount: formatUnits(amount, decimals),
    amountAtomic: amount.toString(),
    settled,
    paused,
    createdAt: Number(createdAt),
    orderId,
    product,
    seller: process.env.NEXT_PUBLIC_SELLER_NAME ?? "the seller",
    claimTx,
  };
}

/** Receipts record each claim id per order: find the order (and product) a claim belongs to. */
export async function findClaimOrder(db: Db, contract: Address, claimId: bigint): Promise<{ orderId: string; product: string } | undefined> {
  const row = await db.get<{ id: string; name: string }>(
    `SELECT i.id, p.name FROM invoices i JOIN products p ON p.id = i.product_id, json_each(json_extract(i.receipt, '$.payees')) AS pe
     WHERE i.receipt IS NOT NULL AND lower(json_extract(i.receipt, '$.claimsContract')) = lower(?) AND json_extract(pe.value, '$.claimId') = ? LIMIT 1`,
    [contract, claimId.toString()],
  );
  return row && { orderId: row.id, product: row.name };
}
