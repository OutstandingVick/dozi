/** Message the owner signs (MetaMask) to authorize an owner action from any device. Browser-safe. */
export function ownerActionMessage(action: string, payload: unknown, issuedAt: number): string {
  return `Dozi owner action\naction: ${action}\npayload: ${JSON.stringify(payload)}\nissuedAt: ${issuedAt}`;
}
