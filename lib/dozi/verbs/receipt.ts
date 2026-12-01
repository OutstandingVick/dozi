import { formatUnits, type Address, type Hash } from "viem";
import { EXPLORERS, type ChainId } from "../config";
import type { Decimals } from "./quote";
import type { Conversion } from "./convert";
import type { Payment } from "./pay";

export type TxEntry = { label: string; hash: Hash; url: string; expectRevert?: boolean };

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
