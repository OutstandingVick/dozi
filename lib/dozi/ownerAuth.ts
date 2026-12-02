import { verifyMessage, type Address, type Hex } from "viem";
import { ownerActionMessage } from "./ownerAction";

export class OwnerAuthError extends Error {
  constructor(message: string, readonly status = 401) {
    super(message);
    this.name = "OwnerAuthError";
  }
}

/** Check that `signature` is the owner's signature over this exact action and payload, signed recently. */
export async function requireOwner(args: { owner: Address; action: string; payload: unknown; issuedAt: number; signature: Hex; now?: number; maxAgeMs?: number }) {
  const now = args.now ?? Date.now();
  if (!Number.isFinite(args.issuedAt) || Math.abs(now - args.issuedAt) > (args.maxAgeMs ?? 5 * 60_000)) throw new OwnerAuthError("signature expired; sign again");
  const ok = await verifyMessage({ address: args.owner, message: ownerActionMessage(args.action, args.payload, args.issuedAt), signature: args.signature }).catch(() => false);
  if (!ok) throw new OwnerAuthError("not signed by the owner", 403);
}
