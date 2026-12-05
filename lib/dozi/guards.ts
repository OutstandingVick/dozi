import { parseUnits, type Address } from "viem";
import type { Order } from "./order";
import type { ReadClaims } from "./doziClaims";
import { orderIdToBytes32 } from "./doziClaims";
import type { RateReference } from "./rates";

/** Rule-based checks. Each returns a result instead of throwing so a run can report all failures at once. */
export type GuardResult = { guard: string; ok: boolean; detail: string };

const pass = (guard: string, detail: string): GuardResult => ({ guard, ok: true, detail });
const fail = (guard: string, detail: string): GuardResult => ({ guard, ok: false, detail });

/**
 * Payee amounts must match the cost sheet exactly: one payee per cost-sheet role, the same naira,
 * no extra roles, no missing roles, no zero amounts, no address paid twice.
 */
export function checkCostSheet(order: Order, cngnDecimals: number): GuardResult {
  const g = "cost-sheet";
  const sheet = new Map<string, bigint>();
  for (const line of order.costSheet) {
    if (sheet.has(line.role)) return fail(g, `cost sheet lists role "${line.role}" twice`);
    sheet.set(line.role, parseUnits(line.ngn, cngnDecimals));
  }
  const seenRoles = new Set<string>();
  const seenAddrs = new Set<string>();
  for (const p of order.payees) {
    const owed = sheet.get(p.role);
    if (owed === undefined) return fail(g, `payee ${p.address} has role "${p.role}", which is not on the cost sheet`);
    if (seenRoles.has(p.role)) return fail(g, `role "${p.role}" is paid twice`);
    if (seenAddrs.has(p.address.toLowerCase())) return fail(g, `address ${p.address} appears twice`);
    const amount = parseUnits(p.ngn, cngnDecimals);
    if (amount === 0n) return fail(g, `role "${p.role}" has a zero amount`);
    if (amount !== owed) return fail(g, `role "${p.role}" pays ₦${p.ngn} but the cost sheet says ₦${order.costSheet.find((l) => l.role === p.role)!.ngn}`);
    seenRoles.add(p.role);
    seenAddrs.add(p.address.toLowerCase());
  }
  const missing = [...sheet.keys()].filter((r) => !seenRoles.has(r));
  if (missing.length) return fail(g, `no payee for cost-sheet role(s): ${missing.join(", ")}`);
  return pass(g, `${order.payees.length} payees match the cost sheet`);
}

/** The USD₮ the conversion needs must not exceed what the buyer paid. */
export function checkFundsCover(order: Order, usdtNeeded: bigint, usdtDecimals: number): GuardResult {
  const g = "funds-cover";
  const paid = parseUnits(order.usdtPaid, usdtDecimals);
  return usdtNeeded <= paid
    ? pass(g, `needs ${usdtNeeded} of ${paid} atomic USD₮ paid`)
    : fail(g, `conversion needs ${usdtNeeded} atomic USD₮ but the order paid only ${paid}`);
}

/** The order must not already be paid on-chain (DoziClaims.orderPaid). */
export async function checkNotDuplicate(claims: ReadClaims, orderId: string): Promise<GuardResult> {
  const g = "duplicate-order";
  return (await claims.orderPaid(orderIdToBytes32(orderId)))
    ? fail(g, `order "${orderId}" was already paid`)
    : pass(g, `order "${orderId}" has not been paid`);
}

/** Every payee must be on the owner's allowlist in DoziClaims. */
export async function checkPayeesAllowlisted(claims: ReadClaims, payees: readonly Address[]): Promise<GuardResult> {
  const g = "payee-allowlist";
  const results = await Promise.all(payees.map(async (a) => [a, await claims.isPayee(a)] as const));
  const unknown = results.filter(([, ok]) => !ok).map(([a]) => a);
  return unknown.length
    ? fail(g, `not on the owner's payee allowlist: ${unknown.join(", ")}`)
    : pass(g, `all ${payees.length} payees are allowlisted`);
}

/**
 * Where the reference rate comes from. The agent uses `reference(cngnOut)` (live, see rates.ts);
 * the Phase 1 script still reads the plain `ngnPerUsdt()` value.
 */
export type ReferenceRateSource = {
  name: string;
  ngnPerUsdt(): Promise<string | undefined>;
  reference?(cngnOut: bigint): Promise<RateReference | undefined>;
};

export function envReferenceRate(value: string | undefined): ReferenceRateSource {
  const name = "env:REFERENCE_NGN_PER_USDT";
  return {
    name,
    ngnPerUsdt: async () => value,
    reference: async () => (value ? { ngnPerUsdt: value, sources: [{ name, rate: value }], failed: [], fallback: false, at: Date.now() } : undefined),
  };
}

const FX_DP = 6;

/** Deviation of `rate` from `reference`, in basis points (rounded up). */
export function deviationBps(rate: string, reference: string): bigint {
  const r = parseUnits(rate, FX_DP);
  const ref = parseUnits(reference, FX_DP);
  if (ref === 0n) throw new Error("reference rate is zero");
  const diff = r > ref ? r - ref : ref - r;
  return (diff * 10_000n + ref - 1n) / ref;
}

/**
 * The quoted rate (cNGN per USD₮) must be within `maxBps` of the reference rate.
 * Fails closed: with no reference rate there is nothing to compare against, so the run stops.
 */
export async function checkRate(rate: string, source: ReferenceRateSource, maxBps: number): Promise<GuardResult> {
  const g = "fx-rate";
  const reference = await source.ngnPerUsdt();
  if (!reference) return fail(g, `no reference rate from ${source.name}`);
  const bps = deviationBps(rate, reference);
  return bps <= BigInt(maxBps)
    ? pass(g, `rate ${rate} is ${bps} bps from reference ${reference} (max ${maxBps})`)
    : fail(g, `rate ${rate} is ${bps} bps from reference ${reference}, above the ${maxBps} bps limit`);
}

export type MarketRateResult = GuardResult & {
  /** Signed deviation of the quote from the reference, in bps: negative means fewer cNGN than market. */
  deviationBps: number;
  reference: RateReference;
};

const pct = (bps: bigint) => (Number(bps) / 100).toFixed(2);

/**
 * The firm quote must not be worse than the live reference by more than `maxBps`.
 * "Worse" means fewer cNGN per USD₮; a better-than-market quote always passes.
 */
export function checkMarketRate(rate: string, reference: RateReference, maxBps: number): MarketRateResult {
  const g = "fx-rate";
  const r = parseUnits(rate, FX_DP);
  const ref = parseUnits(reference.ngnPerUsdt, FX_DP);
  if (ref === 0n) throw new Error("reference rate is zero");
  const bps = deviationBps(rate, reference.ngnPerUsdt);
  const worse = r < ref;
  const deviation = Number(worse ? -bps : bps);
  const from = reference.sources.map((s) => `${s.name} ${s.rate}`).join(", ") + (reference.fallback ? " — fallback, no live source answered" : "");
  if (worse && bps > BigInt(maxBps)) {
    return { guard: g, ok: false, detail: `rate ${rate} is ${pct(bps)}% worse than market (ref ${reference.ngnPerUsdt} from ${from}); limit ${pct(BigInt(maxBps))}%`, deviationBps: deviation, reference };
  }
  return { guard: g, ok: true, detail: `rate ${rate} is ${pct(bps)}% ${worse ? "worse" : "better"} than market (ref ${reference.ngnPerUsdt} from ${from})`, deviationBps: deviation, reference };
}

export type { Address };
