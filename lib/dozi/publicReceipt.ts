import { createPublicClient, formatUnits, getAddress, http, type Address } from "viem";
import { celo } from "viem/chains";
import { doziClaimsAbi } from "./abi/doziClaims";
import type { Db } from "./store/db";
import { payeeLabels } from "./store/invites";
import { getInvoice } from "./store/invoices";
import { getProduct } from "./store/products";

type StoredReceipt = {
  claimsContract: string;
  conversion: { usdtIn: string; cngnReceived: string; rate: string };
  payees: { address: string; amount: string; claimId: string }[];
  totalCngn: string;
  createdAt: string;
  transactions: { label: string; hash: string; url: string; expectRevert?: boolean; tagCheck?: { ok: boolean; codes: string[] } }[];
  allTagged?: boolean;
  rateCheck?: { referenceRate: string; sources: { name: string; rate: string }[]; deviationBps: number; fallback: boolean };
};

export type PublicReceipt = {
  orderId: string;
  product: string;
  seller: string;
  settledAt: string;
  usdtReceived: string;
  usdtConverted: string;
  rate: string;
  /** Market reference the agent compared the quote with (absent on Phase 1 receipts). */
  reference: { rate: string; sources: string[]; deviationBps: number; fallback: boolean } | null;
  totalNaira: string;
  makers: { label: string; role: string | null; naira: string; claimId: string; claimed: boolean | null; claimPath: string }[];
  /** tagged: true/false = verifyTx result for a Dozi-sent tx; null = not Dozi's (the customer's own payment). */
  transactions: { label: string; hash: string; url: string; tagged: boolean | null; codes: string[]; doziSent: boolean; expectRevert?: boolean }[];
  attributionTag: string;
  allTagged: boolean | null;
  contract: Address;
};

/**
 * The public receipt for a settled order. Makers appear by label only (no addresses, names or
 * phone numbers beyond the label the seller chose). Claim status is read live from the contract.
 */
export async function publicReceipt(
  db: Db,
  orderId: string,
  opts: { v1Address?: string; rpcUrl?: string; attributionTag?: string; verify?: (hash: `0x${string}`) => Promise<string[]> } = {},
): Promise<PublicReceipt | undefined> {
  const inv = await getInvoice(db, orderId);
  if (!inv || inv.status !== "settled" || !inv.receipt) return undefined;
  const r = inv.receipt as StoredReceipt;
  const product = (await getProduct(db, inv.productId))?.name ?? "Order";
  const labels = await payeeLabels(db);
  const contract = getAddress(r.claimsContract);
  const client = createPublicClient({ chain: celo, transport: http(opts.rpcUrl) });
  const v1 = !!opts.v1Address && contract.toLowerCase() === opts.v1Address.toLowerCase();

  const relays = await db.all<{ claim_id: string; tx_hash: string }>("SELECT claim_id, tx_hash FROM relays WHERE contract = ? AND status = 'confirmed'", [contract.toLowerCase()]);
  const makers = await Promise.all(
    r.payees.map(async (p, i) => {
      const who = labels.get(p.address.toLowerCase());
      const claimed = await client
        .readContract({ address: contract, abi: doziClaimsAbi, functionName: "claims", args: [BigInt(p.claimId)] })
        .then((c) => c[2])
        .catch(() => null);
      return { label: who?.label ?? `Maker ${i + 1}`, role: who?.role ?? null, naira: p.amount, claimId: p.claimId, claimed, claimPath: `/claim/${p.claimId}${v1 ? "?v=1" : ""}` };
    }),
  );
  const tag = opts.attributionTag ?? (r as { attributionTag?: string }).attributionTag ?? "";
  // Gasless claims happen after the receipt was written: verify their tags live.
  const claimTxs = await Promise.all(
    relays
      .filter((x) => r.payees.some((p) => p.claimId === x.claim_id))
      .map(async (x) => {
        const codes = opts.verify ? await opts.verify(x.tx_hash as `0x${string}`).catch(() => [] as string[]) : [];
        return { label: `claim #${x.claim_id} (gasless, relayed)`, hash: x.tx_hash, url: `https://celoscan.io/tx/${x.tx_hash}`, tagged: opts.verify ? codes.includes(tag) : null, codes, doziSent: true };
      }),
  );

  return {
    orderId,
    product,
    seller: process.env.NEXT_PUBLIC_SELLER_NAME ?? "Seller",
    settledAt: inv.updatedAt,
    usdtReceived: formatUnits(inv.amountAtomic, 6),
    usdtConverted: r.conversion.usdtIn,
    rate: r.conversion.rate,
    reference: r.rateCheck
      ? { rate: r.rateCheck.referenceRate, sources: r.rateCheck.sources.map((x) => x.name), deviationBps: r.rateCheck.deviationBps, fallback: r.rateCheck.fallback }
      : null,
    totalNaira: r.totalCngn,
    makers,
    transactions: [
      ...(inv.payTxHash ? [{ label: "customer payment (USD₮)", hash: inv.payTxHash, url: `https://celoscan.io/tx/${inv.payTxHash}`, tagged: null, codes: [], doziSent: false }] : []),
      ...r.transactions.map((t) => ({ label: t.label, hash: t.hash, url: t.url, tagged: t.tagCheck ? t.tagCheck.ok : null, codes: t.tagCheck?.codes ?? [], doziSent: true, expectRevert: t.expectRevert })),
      ...claimTxs,
    ],
    allTagged: [...r.transactions.map((t) => t.tagCheck?.ok ?? false), ...claimTxs.map((c) => c.tagged ?? false)].every(Boolean),
    attributionTag: tag,
    contract,
  };
}
