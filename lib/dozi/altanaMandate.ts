import { getAddress, toFunctionSelector, type Address, type Hex } from "viem";

/** Browser-safe: the Dozi mandate (policy) for an Altana session. No node or SDK imports. */

const USDT = getAddress("0x48065fbBE25f71C9282ddf5e1cD6D6A887483D5e");
const CNGN = getAddress("0xF6829D7393dAe24509eb1E52eE8e572e2E271a4f");
const TEXTILE_REACTOR = getAddress("0xa9AA0a64769cBed4d3B1Ceb4Df01CdE915C235b3");

export const CREATE_CLAIMS_SIG = "createClaims(bytes32,address[],uint256[])";
export const APPROVE_SIG = "approve(address,uint256)";

export type MandateInput = {
  claims: Address;
  /** Daily caps, in atomic units. */
  usdtPerDay: bigint;
  cngnPerDay: bigint;
  /** Session lifetime. */
  days: number;
  now?: number;
};

/** The policy Dozi asks Altana for: four call targets, two spend caps, an expiry. */
export function doziMandate(m: MandateInput) {
  if (m.days <= 0 || m.days > 90) throw new Error("mandate must last 1–90 days");
  return {
    permissions: {
      calls: [
        // Approvals are limited to the two tokens. Altana can't restrict the spender argument,
        // so the daily spend caps below are what bound an approval's value.
        { to: USDT, signature: APPROVE_SIG },
        { to: CNGN, signature: APPROVE_SIG },
        // Textile swaps: the reactor's executeBatch calldata comes from Textile's quote.
        { to: TEXTILE_REACTOR },
        // Paying makers: only createClaims on DoziClaims, whose allowlist the owner controls.
        { to: m.claims, signature: CREATE_CLAIMS_SIG },
      ],
      spend: [
        { limit: m.usdtPerDay, period: "day" as const, token: USDT },
        { limit: m.cngnPerDay, period: "day" as const, token: CNGN },
      ],
    },
    expiry: Math.floor((m.now ?? Date.now()) / 1000) + m.days * 86_400,
  };
}

export type MandateCalls = ReturnType<typeof doziMandate>["permissions"]["calls"];

/** True if `call` is allowed by the mandate (mirrors Altana's on-chain check; used to fail early). */
export function mandateAllows(calls: MandateCalls, call: { to: Address; data?: Hex }): boolean {
  const selector = call.data && call.data.length >= 10 ? call.data.slice(0, 10).toLowerCase() : undefined;
  return calls.some((p) => {
    if ("to" in p && p.to.toLowerCase() !== call.to.toLowerCase()) return false;
    if ("signature" in p && p.signature) return selector === toFunctionSelector(p.signature).toLowerCase();
    return true;
  });
}


/** JSON-safe form (bigints as strings) for APIs and display. */
export function mandateJson(m: ReturnType<typeof doziMandate>) {
  return { ...m, permissions: { ...m.permissions, spend: m.permissions.spend.map((s) => ({ ...s, limit: s.limit.toString() })) } };
}

/** Defaults: 5 USD₮ and ₦10,000 per day, 7 days. Override with ALTANA_USDT_PER_DAY / ALTANA_CNGN_PER_DAY / ALTANA_DAYS. */
export function mandateFromEnv(claims: Address, env: Record<string, string | undefined>, now?: number) {
  const atomic = (v: string | undefined, d: string) => BigInt(Math.round(Number(v ?? d) * 1e6));
  return doziMandate({ claims, usdtPerDay: atomic(env.ALTANA_USDT_PER_DAY, "5"), cngnPerDay: atomic(env.ALTANA_CNGN_PER_DAY, "10000"), days: Number(env.ALTANA_DAYS ?? 7), now });
}

export type { Hex };
