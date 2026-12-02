/** EIP-712 message a maker signs to accept an invite (proves they control the address). Browser-safe. */
export const JOIN_TYPES = { Join: [{ name: "invite", type: "string" }, { name: "label", type: "string" }] } as const;

export function joinTypedData(inviteId: string, label: string) {
  return {
    domain: { name: "Dozi", version: "1", chainId: 42220 },
    types: JOIN_TYPES,
    primaryType: "Join" as const,
    message: { invite: inviteId, label },
  };
}
