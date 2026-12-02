import type { Address } from "viem";

/** EIP-712 typed data for DoziClaimsV2.claimWithSig. Browser-safe; shared by the claim page and the relayer. */
export const CLAIM_TYPES = {
  Claim: [
    { name: "claimId", type: "uint256" },
    { name: "payee", type: "address" },
    { name: "deadline", type: "uint256" },
  ],
} as const;

export function claimDomain(verifyingContract: Address, chainId = 42220) {
  return { name: "DoziClaims", version: "2", chainId, verifyingContract } as const;
}

export function claimTypedData(contract: Address, claimId: bigint, payee: Address, deadline: bigint, chainId = 42220) {
  return { domain: claimDomain(contract, chainId), types: CLAIM_TYPES, primaryType: "Claim" as const, message: { claimId, payee, deadline } };
}
