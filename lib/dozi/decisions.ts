import { verifyMessage, type Address, type Hex } from "viem";
import { eventsFor, logEvent, type Db } from "./store/db";
import { getInvoice, transition } from "./store/invoices";

import { decisionMessage, type Decision } from "./decisionMessage";

export { decisionMessage, type Decision };

export class DecisionError extends Error {
  constructor(message: string, readonly status = 400) {
    super(message);
    this.name = "DecisionError";
  }
}

/**
 * Apply an owner decision to a held order, after checking the owner's signature.
 * Approve re-queues the order as paid: the agent runs every guard again, and the payees still
 * come only from the cost sheet, so approval can never pay an unlisted address. Reject ends it.
 */
export async function applyDecision(
  db: Db,
  args: { invoiceId: string; decision: Decision; issuedAt: number; signature: Hex; owner: Address; now?: number; maxAgeMs?: number },
): Promise<void> {
  const now = args.now ?? Date.now();
  if (Math.abs(now - args.issuedAt) > (args.maxAgeMs ?? 5 * 60_000)) throw new DecisionError("signature expired; sign again");
  const ok = await verifyMessage({ address: args.owner, message: decisionMessage(args.invoiceId, args.decision, args.issuedAt), signature: args.signature }).catch(() => false);
  if (!ok) throw new DecisionError("not signed by the owner", 403);

  const inv = await getInvoice(db, args.invoiceId);
  if (!inv) throw new DecisionError("unknown order", 404);
  if (inv.status !== "held") throw new DecisionError(`order is ${inv.status}, not held`, 409);

  await db.tx(async (tx) => {
    if (args.decision === "approve") {
      await transition(tx, inv.id, "held", "paid");
      await logEvent(tx, inv.id, "owner.approved", "owner approved; guards will run again before paying", { signature: args.signature, issuedAt: args.issuedAt });
    } else {
      await transition(tx, inv.id, "held", "rejected");
      await logEvent(tx, inv.id, "order.rejected", "owner rejected the order; nothing was paid", { signature: args.signature, issuedAt: args.issuedAt });
    }
  });
}

/** True when the owner approved the order after it was last held. */
export async function ownerApproved(db: Db, invoiceId: string): Promise<boolean> {
  const events = await eventsFor(db, invoiceId);
  const lastHold = events.findLastIndex((e) => e.kind === "order.held");
  const lastApproval = events.findLastIndex((e) => e.kind === "owner.approved");
  return lastApproval > lastHold && lastHold !== -1;
}
