export type Decision = "approve" | "reject";

/** The exact text the owner signs in MetaMask (shared by the browser and the server). */
export function decisionMessage(invoiceId: string, decision: Decision, issuedAt: number): string {
  return `Dozi owner decision\norder: ${invoiceId}\ndecision: ${decision}\nissuedAt: ${issuedAt}`;
}
