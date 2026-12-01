import { randomBytes } from "node:crypto";
import type { Account, Address, Hex } from "viem";
import { TEXTILE_API } from "./config";

/**
 * Minimal client for Textile FX RFQ v2 (https://fx-docs.textilecredit.com/api/v2/rfq.html).
 * Keyless: the taker proves control of its wallet with an EIP-712 TakerControl signature.
 */

export type Pair = {
  chainId: number;
  sellToken: Address;
  buyToken: Address;
} & ({ sellAmount: bigint; buyAmount?: never } | { buyAmount: bigint; sellAmount?: never });

export type TxRequest = { to: Address; data: Hex; value: string; chainId: number };

export type PreviewResponse = {
  status: "preview";
  sellAmount: string;
  buyAmount: string;
  feeAmount: string;
  takerPays: string;
  rateRay: string;
};

export type FirmQuote = {
  sellAmount: string;
  buyAmount: string;
  feeAmount: string;
  takerPays: string;
  rateRay: string;
  expiresAt: string | number;
  reactor: Address;
  taker: Address;
};

export type RequestResponse =
  | {
      status: "quoted";
      rfqId: string;
      claimToken: string;
      quote: FirmQuote;
      transactions: { approval: TxRequest; swap: TxRequest };
    }
  | { status: "no_quote"; reason: string; availableSellAmount?: string; availableBuyAmount?: string };

export type RfqStatus = {
  status: "soliciting" | "quoted" | "no_quote" | "submitted" | "filled" | "failed" | "expired";
  sellAmount?: string;
  buyAmount?: string;
};

export class TextileError extends Error {
  constructor(
    readonly path: string,
    readonly httpStatus: number,
    readonly body: unknown,
  ) {
    super(`Textile ${path} failed (${httpStatus}): ${JSON.stringify(body)}`);
    this.name = "TextileError";
  }
}

type Fetch = typeof fetch;

function pairBody(p: Pair) {
  return {
    chainId: p.chainId,
    sellToken: p.sellToken,
    buyToken: p.buyToken,
    ...(p.sellAmount !== undefined ? { sellAmount: p.sellAmount.toString() } : { buyAmount: p.buyAmount!.toString() }),
  };
}

/** Normalise expiresAt (unix seconds, unix ms, or ISO string) to epoch milliseconds. */
export function expiresAtMs(value: string | number): number {
  if (typeof value === "number" || /^\d+$/.test(value)) {
    const n = Number(value);
    return n < 1e12 ? n * 1000 : n;
  }
  const t = Date.parse(value);
  if (Number.isNaN(t)) throw new Error(`unparseable expiresAt: ${value}`);
  return t;
}

export async function signTakerProof(account: Account, chainId: number, now = Date.now()) {
  if (!account.signTypedData) throw new Error("account cannot sign typed data");
  const nonce = `0x${randomBytes(32).toString("hex")}` as Hex;
  const issuedAt = now;
  const signature = await account.signTypedData({
    domain: { name: "Textile Taker Control", version: "1", chainId },
    types: {
      TakerControl: [
        { name: "taker", type: "address" },
        { name: "chainId", type: "uint256" },
        { name: "nonce", type: "bytes32" },
        { name: "issuedAt", type: "uint256" },
      ],
    },
    primaryType: "TakerControl",
    message: { taker: account.address, chainId: BigInt(chainId), nonce, issuedAt: BigInt(issuedAt) },
  });
  return { nonce, issuedAt, signature };
}

export function createTextileClient(opts: { baseUrl?: string; fetch?: Fetch } = {}) {
  const base = opts.baseUrl ?? TEXTILE_API;
  const doFetch = opts.fetch ?? fetch;

  async function call<T>(path: string, body?: unknown, claimToken?: string): Promise<T> {
    const res = await doFetch(base + path, {
      method: body === undefined ? "GET" : "POST",
      headers: { "content-type": "application/json", ...(claimToken ? { "X-Rfq-Claim": claimToken } : {}) },
      body: body === undefined ? undefined : JSON.stringify(body),
      // The docs ask for a 75 s timeout: firm quotes block while makers answer.
      signal: AbortSignal.timeout(75_000),
    });
    const json = (await res.json().catch(() => ({}))) as { data?: T };
    if (!res.ok || json.data === undefined) throw new TextileError(path, res.status, json);
    return json.data;
  }

  return {
    /** Indicative price. No signing, no reservation. */
    preview: (p: Pair) => call<PreviewResponse>("/rfq/preview", pairBody(p)),

    /** Firm quote bound to `account`. Returns ready-to-send approval + swap transactions. */
    request: async (p: Pair, account: Account) =>
      call<RequestResponse>("/rfq/request", {
        ...pairBody(p),
        taker: account.address,
        takerProof: await signTakerProof(account, p.chainId),
      }),

    submit: (rfqId: string, txHash: Hex, claimToken: string) =>
      call<unknown>(`/rfq/${rfqId}/submit`, { txHash }, claimToken),

    status: (rfqId: string, claimToken: string) => call<RfqStatus>(`/rfq/${rfqId}`, undefined, claimToken),

    cancel: (rfqId: string, claimToken: string) => call<unknown>(`/rfq/${rfqId}/cancel`, {}, claimToken),
  };
}

export type TextileClient = ReturnType<typeof createTextileClient>;
