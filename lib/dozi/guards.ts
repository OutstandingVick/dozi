import { parseUnits, type Address } from "viem";
import type { Order } from "./order";
import type { ReadClaims } from "./doziClaims";
import { orderIdToBytes32 } from "./doziClaims";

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

export type { Address };
