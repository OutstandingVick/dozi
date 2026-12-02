import { getAddress, type Address } from "viem";
import v1 from "../../deployments/42220.json";

/**
 * Which DoziClaims the app talks to. Browser-safe. v1 stays the default until v2 is deployed and
 * NEXT_PUBLIC_DOZI_CLAIMS_ADDRESS / NEXT_PUBLIC_DOZI_CLAIMS_VERSION=2 are set (server code uses
 * DOZI_CLAIMS_ADDRESS / DOZI_CLAIMS_VERSION, which take precedence there).
 */
export type ClaimsVersion = 1 | 2;

export const V1 = { address: getAddress(v1.address), owner: getAddress(v1.owner), token: getAddress(v1.token), block: BigInt(v1.block), version: 1 as const };

export function activeClaims(env: Record<string, string | undefined> = {
  DOZI_CLAIMS_ADDRESS: process.env.DOZI_CLAIMS_ADDRESS,
  DOZI_CLAIMS_VERSION: process.env.DOZI_CLAIMS_VERSION,
  NEXT_PUBLIC_DOZI_CLAIMS_ADDRESS: process.env.NEXT_PUBLIC_DOZI_CLAIMS_ADDRESS,
  NEXT_PUBLIC_DOZI_CLAIMS_VERSION: process.env.NEXT_PUBLIC_DOZI_CLAIMS_VERSION,
}): { address: Address; version: ClaimsVersion; owner: Address; token: Address } {
  const address = env.DOZI_CLAIMS_ADDRESS ?? env.NEXT_PUBLIC_DOZI_CLAIMS_ADDRESS;
  const version = Number(env.DOZI_CLAIMS_VERSION ?? env.NEXT_PUBLIC_DOZI_CLAIMS_VERSION ?? (address && address.toLowerCase() !== V1.address.toLowerCase() ? 2 : 1));
  if (version !== 1 && version !== 2) throw new Error(`DOZI_CLAIMS_VERSION must be 1 or 2, got ${version}`);
  return { address: address ? getAddress(address) : V1.address, version, owner: V1.owner, token: V1.token };
}
