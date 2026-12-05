import { formatUnits, type Address, type Hash } from "viem";
import { verifyTx } from "@celo/attribution-tags";
import type { DoziPublicClient } from "../clients";
import { EXPLORERS, type ChainId } from "../config";
import type { Decimals } from "./quote";
import type { Conversion } from "./convert";
import type { Payment } from "./pay";

export type TagCheck = { ok: boolean; codes: string[] };

export type TxEntry = { label: string; hash: Hash; url: string; expectRevert?: boolean; tagCheck?: TagCheck };

/** What the FX guard compared, recorded on every agent receipt. deviationBps < 0 = fewer cNGN than market. */
export type ReceiptRateCheck = {
  quotedRate: string;
  referenceRate: string;
  sources: { name: string; rate: string }[];
  failedSources: { name: string; error: string }[];
  /** True when no live source answered and the env rate was used. */
  fallback: boolean;
  deviationBps: number;
  maxRateBps: number;
  requoted: boolean;
};

export type Receipt = {
  version: 1;
  orderId: string;
  orderIdHash: `0x${string}`;
  chainId: ChainId;
  agent: Address;
  claimsContract: Address;
  attributionTag: string;
  createdAt: string;
  conversion: {
    rfqId: string;
    usdtIn: string;
    cngnReceived: string;
    rate: string;
  };
  payees: { address: Address; amount: string; claimId: string }[];
  totalCngn: string;
  transactions: TxEntry[];
  /** Set by verifyReceiptTags: true only when every transaction carries the attribution tag. */
  allTagged?: boolean;
  /** Reference rate, its sources and the quote's deviation (agent orders). */
  rateCheck?: ReceiptRateCheck;
};

export type ExtraTx = { label: string; hash: Hash; expectRevert?: boolean };

/** receipt — the record of one order: amounts, rate, every tx hash with an explorer link. */
export function buildReceipt(args: {
  chainId: ChainId;
  agent: Address;
  claimsContract: Address;
  attributionTag: string;
  decimals: Decimals;
  conversion: Conversion;
  payment: Payment;
  extra?: ExtraTx[];
  now?: Date;
}): Receipt {
  const { chainId, decimals, conversion, payment } = args;
  const link = (hash: Hash) => `${EXPLORERS[chainId]}/tx/${hash}`;
  const entry = (label: string, hash: Hash, expectRevert?: boolean): TxEntry => ({
    label,
    hash,
    url: link(hash),
    ...(expectRevert ? { expectRevert } : {}),
  });

  return {
    version: 1,
    orderId: payment.orderId,
    orderIdHash: payment.orderIdHash,
    chainId,
    agent: args.agent,
    claimsContract: args.claimsContract,
    attributionTag: args.attributionTag,
    createdAt: (args.now ?? new Date()).toISOString(),
    conversion: {
      rfqId: conversion.rfqId,
      usdtIn: formatUnits(conversion.usdtIn, decimals.usdt),
      cngnReceived: formatUnits(conversion.cngnReceived, decimals.cngn),
      rate: conversion.rate,
    },
    payees: payment.claims.map((c) => ({
      address: c.payee,
      amount: formatUnits(c.amount, decimals.cngn),
      claimId: c.claimId.toString(),
    })),
    totalCngn: formatUnits(payment.total, decimals.cngn),
    transactions: [
      ...conversion.approvalHashes.map((h) => entry("approve USD₮ → Textile reactor", h)),
      entry("convert USD₮ → cNGN (Textile FX)", conversion.swapHash),
      ...payment.approvalHashes.map((h) => entry("approve cNGN → DoziClaims", h)),
      entry("createClaims", payment.createHash),
      ...(args.extra ?? []).map((x) => entry(x.label, x.hash, x.expectRevert)),
    ],
  };
}

type Verifier = (args: { client: DoziPublicClient; hash: Hash }) => Promise<{ codes: string[] } | null>;

/**
 * Run verifyTx on every transaction in the receipt and record whether it carries
 * `receipt.attributionTag`. Reverted transactions are checked too: the tag is in the calldata.
 */
export async function verifyReceiptTags(
  receipt: Receipt,
  client: DoziPublicClient,
  verifier: Verifier = verifyTx as unknown as Verifier,
): Promise<Receipt> {
  const transactions = await Promise.all(
    receipt.transactions.map(async (tx) => {
      const decoded = await verifier({ client, hash: tx.hash }).catch(() => null);
      const codes = decoded?.codes ?? [];
      return { ...tx, tagCheck: { ok: codes.includes(receipt.attributionTag), codes } };
    }),
  );
  return { ...receipt, transactions, allTagged: transactions.every((t) => t.tagCheck.ok) };
}

/** receipt — build the order receipt and verify the attribution tag on every transaction. */
export async function receipt(args: Parameters<typeof buildReceipt>[0] & { client: DoziPublicClient }): Promise<Receipt> {
  const { client, ...rest } = args;
  return verifyReceiptTags(buildReceipt(rest), client);
}
