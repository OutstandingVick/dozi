import { formatUnits, parseUnits } from "viem";
import { ADDRESSES } from "./config";
import type { TextileClient } from "./textile";
import { parsePreview, type Decimals } from "./verbs/quote";

/**
 * Live USD→NGN reference for the FX guard. Two independent sources: a public FX API and a
 * Textile *preview* (indicative, unsigned) quote for the same size. The reference is the median
 * of the sources that answer. If none answers, the env rate is used and the result says so.
 */

export type RateSourceResult = { name: string; rate: string };

export type RateReference = {
  /** cNGN (≈ ₦) per 1 USD₮, decimal string. */
  ngnPerUsdt: string;
  /** Sources that answered, with their rates. */
  sources: RateSourceResult[];
  /** Sources that failed or timed out. */
  failed: { name: string; error: string }[];
  /** True when no live source answered and the env rate was used. */
  fallback: boolean;
  /** Epoch ms when the reference was computed. */
  at: number;
};

export type LiveRateSource = { name: string; rate(cngnOut: bigint, signal: AbortSignal): Promise<string> };

type Fetch = typeof fetch;

const DP = 6;
const RATE_RE = /^\d+(\.\d+)?$/;

/** Median of decimal rate strings (mean of the middle two for an even count). */
export function median(rates: string[]): string {
  if (!rates.length) throw new Error("median of no rates");
  const xs = rates.map((r) => parseUnits(r, DP)).sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));
  const mid = Math.floor(xs.length / 2);
  const m = xs.length % 2 ? xs[mid] : (xs[mid - 1] + xs[mid]) / 2n;
  return formatUnits(m, DP);
}

/** Public FX API (open.er-api.com, no key). Market USD→NGN, updated daily. */
export function fxApiSource(opts: { fetch?: Fetch; url?: string } = {}): LiveRateSource {
  const doFetch = opts.fetch ?? fetch;
  const url = opts.url ?? "https://open.er-api.com/v6/latest/USD";
  return {
    name: "open.er-api.com",
    async rate(_cngnOut, signal) {
      const res = await doFetch(url, { signal });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const body = (await res.json()) as { result?: string; rates?: Record<string, number> };
      const ngn = body.rates?.NGN;
      if (body.result !== "success" || typeof ngn !== "number" || !(ngn > 0)) throw new Error("no NGN rate in response");
      return ngn.toFixed(DP);
    },
  };
}

/** Textile preview quote for the same cNGN size as the order: indicative, no signing, no reservation. */
export function textilePreviewSource(textile: Pick<TextileClient, "preview">, chainId: number, decimals: Decimals): LiveRateSource {
  return {
    name: "textile-preview",
    async rate(cngnOut, signal) {
      const preview = textile.preview({ chainId, sellToken: ADDRESSES.usdt, buyToken: ADDRESSES.cngn, buyAmount: cngnOut });
      const aborted = new Promise<never>((_, reject) => signal.addEventListener("abort", () => reject(new Error("timed out")), { once: true }));
      return parsePreview(await Promise.race([preview, aborted]), decimals).rate;
    },
  };
}

export type ReferenceRateProvider = {
  name: string;
  /** Plain value, kept for the Phase 1 checkRate guard. */
  ngnPerUsdt(): Promise<string | undefined>;
  /** Reference for an order of `cngnOut` atomic cNGN, with sources and fallback flag. */
  reference(cngnOut: bigint): Promise<RateReference | undefined>;
};

/**
 * Median of live sources, cached `cacheMs` per order size, each source capped at `timeoutMs`.
 * With no live answer, falls back to `fallback` (the env rate) and marks `fallback: true`.
 */
export function liveReferenceRate(opts: {
  sources: LiveRateSource[];
  fallback?: string;
  cacheMs?: number;
  timeoutMs?: number;
  now?: () => number;
}): ReferenceRateProvider {
  const cacheMs = opts.cacheMs ?? 60_000;
  const timeoutMs = opts.timeoutMs ?? 3_000;
  const now = opts.now ?? Date.now;
  const cache = new Map<string, RateReference>();

  async function reference(cngnOut: bigint): Promise<RateReference | undefined> {
    const key = cngnOut.toString();
    const hit = cache.get(key);
    if (hit && now() - hit.at < cacheMs) return hit;

    const settled = await Promise.all(
      opts.sources.map(async (s) => {
        const ctrl = new AbortController();
        const timer = setTimeout(() => ctrl.abort(), timeoutMs);
        try {
          const rate = await s.rate(cngnOut, ctrl.signal);
          if (!RATE_RE.test(rate) || parseUnits(rate, DP) === 0n) throw new Error(`bad rate ${rate}`);
          return { ok: true as const, name: s.name, rate };
        } catch (e) {
          return { ok: false as const, name: s.name, error: ctrl.signal.aborted ? `timed out after ${timeoutMs}ms` : e instanceof Error ? e.message : String(e) };
        } finally {
          clearTimeout(timer);
        }
      }),
    );
    const sources = settled.filter((r) => r.ok).map((r) => ({ name: r.name, rate: r.rate }));
    const failed = settled.filter((r) => !r.ok).map((r) => ({ name: r.name, error: r.error }));

    let ref: RateReference | undefined;
    if (sources.length) ref = { ngnPerUsdt: median(sources.map((s) => s.rate)), sources, failed, fallback: false, at: now() };
    else if (opts.fallback) ref = { ngnPerUsdt: opts.fallback, sources: [{ name: "env:REFERENCE_NGN_PER_USDT", rate: opts.fallback }], failed, fallback: true, at: now() };
    // Only cache live answers; a fallback is retried on the next order.
    if (ref && !ref.fallback) cache.set(key, ref);
    return ref;
  }

  return {
    name: `median(${opts.sources.map((s) => s.name).join(", ")})`,
    reference,
    // Used only by the Phase 1 script; the agent uses reference(cngnOut).
    ngnPerUsdt: async () => (await reference(1_000_000_000n))?.ngnPerUsdt,
  };
}
