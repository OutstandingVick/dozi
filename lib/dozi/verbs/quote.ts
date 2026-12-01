import { formatUnits, type Account, type Address, type Hex } from "viem";
import { ADDRESSES } from "../config";
import { expiresAtMs, type FirmQuote, type PreviewResponse, type RequestResponse, type TextileClient, type TxRequest } from "../textile";

export type Decimals = { usdt: number; cngn: number };

export type Quote = {
  /** USD₮ the taker pays, fee included (atomic). */
  usdtIn: bigint;
  /** cNGN received (atomic). Equals the requested amount for exact-output quotes. */
  cngnOut: bigint;
  /** Textile taker fee, in USD₮ (atomic). Already inside usdtIn. */
  feeUsdt: bigint;
  /** Effective rate: cNGN per 1 USD₮, as a decimal string. */
  rate: string;
  /** Epoch ms after which a firm quote can't be executed. Null for previews. */
  expiresAt: number | null;
  /** Present only on firm quotes. */
  firm?: {
    rfqId: string;
    claimToken: string;
    reactor: Address;
    approval: TxRequest;
    swap: TxRequest;
  };
};

export class NoQuoteError extends Error {
  constructor(readonly reason: string) {
    super(`Textile returned no quote: ${reason}`);
    this.name = "NoQuoteError";
  }
}

export class QuoteExpiredError extends Error {
  constructor(readonly expiresAt: number) {
    super(`quote expired at ${new Date(expiresAt).toISOString()}`);
    this.name = "QuoteExpiredError";
  }
}

const RATE_PRECISION = 6;

/** cNGN per USD₮ as a decimal string, from atomic amounts and on-chain decimals. */
export function effectiveRate(usdtIn: bigint, cngnOut: bigint, d: Decimals): string {
  if (usdtIn === 0n) throw new Error("usdtIn is zero");
  // rate = (cngnOut / 10^cngn) / (usdtIn / 10^usdt), kept as fixed-point with RATE_PRECISION decimals.
  const scaled = (cngnOut * 10n ** BigInt(d.usdt + RATE_PRECISION)) / (usdtIn * 10n ** BigInt(d.cngn));
  return formatUnits(scaled, RATE_PRECISION);
}

function baseFields(q: PreviewResponse | FirmQuote, d: Decimals) {
  const usdtIn = BigInt(q.takerPays);
  const cngnOut = BigInt(q.buyAmount);
  return { usdtIn, cngnOut, feeUsdt: BigInt(q.feeAmount), rate: effectiveRate(usdtIn, cngnOut, d) };
}

export function parsePreview(p: PreviewResponse, d: Decimals): Quote {
  return { ...baseFields(p, d), expiresAt: null };
}

export function parseFirm(r: RequestResponse, d: Decimals): Quote {
  if (r.status !== "quoted") throw new NoQuoteError(r.reason);
  return {
    ...baseFields(r.quote, d),
    expiresAt: expiresAtMs(r.quote.expiresAt),
    firm: {
      rfqId: r.rfqId,
      claimToken: r.claimToken,
      reactor: r.quote.reactor,
      approval: r.transactions.approval,
      swap: r.transactions.swap,
    },
  };
}

/** Throws QuoteExpiredError if the quote can't safely be executed now (with a safety margin). */
export function assertNotExpired(q: Quote, now = Date.now(), marginMs = 5_000): void {
  if (q.expiresAt !== null && now + marginMs >= q.expiresAt) throw new QuoteExpiredError(q.expiresAt);
}

/**
 * quote — how much USD₮ buys exactly `cngnOut` cNGN on Textile FX.
 * With an `account` it returns a firm, executable quote bound to that wallet; without one, a preview.
 */
export async function quote(args: {
  textile: TextileClient;
  chainId: number;
  cngnOut: bigint;
  decimals: Decimals;
  account?: Account;
}): Promise<Quote> {
  const pair = { chainId: args.chainId, sellToken: ADDRESSES.usdt, buyToken: ADDRESSES.cngn, buyAmount: args.cngnOut } as const;
  if (!args.account) return parsePreview(await args.textile.preview(pair), args.decimals);
  return parseFirm(await args.textile.request(pair, args.account), args.decimals);
}

export type { Hex };
