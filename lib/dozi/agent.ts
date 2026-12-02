import { formatUnits } from "viem";
import { checkCostSheet, checkNotDuplicate, checkPayeesAllowlisted, type GuardResult } from "./guards";
import type { ReadClaims } from "./doziClaims";
import { analyzeNote } from "./llm/analyzeNote";
import type { LlmClient } from "./llm/client";
import { explainDecision } from "./llm/explainDecision";
import { parseOrder, payeeShares, type Order } from "./order";
import { logEvent, type Db } from "./store/db";
import { getInvoice, transition, type Invoice, type InvoiceStatus } from "./store/invoices";
import { getProduct, type Product } from "./store/products";
import type { Decimals } from "./verbs/quote";

/**
 * Turn a paid invoice into a Phase 1 order. The payees come only from the product's cost sheet,
 * never from the customer's note. The on-chain orderId is the invoice id, so DoziClaims'
 * double-pay guard is keyed by invoice.
 */
export function buildOrder(invoice: Invoice, product: Product, usdtDecimals = 6): Order {
  if (invoice.productId !== product.id) throw new Error(`invoice ${invoice.id} is for ${invoice.productId}, not ${product.id}`);
  return parseOrder({
    orderId: invoice.id,
    usdtPaid: formatUnits(invoice.amountAtomic, usdtDecimals),
    costSheet: product.costSheet.map((l) => ({ role: l.payeeLabel, ngn: l.ngnAmount })),
    payees: product.costSheet.map((l) => ({ role: l.payeeLabel, address: l.payeeAddress, ngn: l.ngnAmount })),
  });
}

// ---------------------------------------------------------------------------------------------
// Agent loop
// ---------------------------------------------------------------------------------------------

export type AgentDeps = {
  db: Db;
  llm: LlmClient | null;
  /** Read-only view of DoziClaims (allowlist + orderPaid). */
  claims: ReadClaims;
  decimals: Decimals;
  /** Called when an order is held. Must not throw; must not block for long. */
  onHold?: (invoice: Invoice, reasons: string[], explanation: string) => Promise<void> | void;
};

export type ProcessResult = { invoiceId: string; status: InvoiceStatus | "ready"; reasons: string[] };

/**
 * Checks that decide whether an order may be paid. Rule-based guards and the note check run
 * on every attempt; an owner approval only waives the note flag, never a guard.
 */
export async function checkOrder(deps: AgentDeps, invoice: Invoice, opts: { ownerApproved?: boolean } = {}) {
  const product = getProduct(deps.db, invoice.productId);
  if (!product) throw new Error(`invoice ${invoice.id}: unknown product ${invoice.productId}`);
  const order = buildOrder(invoice, product, deps.decimals.usdt);
  const shares = payeeShares(order, deps.decimals.cngn);

  const note = await analyzeNote(invoice.customerNote, deps.llm);
  logEvent(deps.db, invoice.id, note.suspicious ? "note.flagged" : "note.clean", note.suspicious ? note.reasons.join("; ") : "note has no payment instructions", note);

  const guards: GuardResult[] = [
    checkCostSheet(order, deps.decimals.cngn),
    await checkNotDuplicate(deps.claims, order.orderId),
    await checkPayeesAllowlisted(deps.claims, shares.map((s) => s.address)),
  ];
  for (const g of guards) logEvent(deps.db, invoice.id, g.ok ? "guard.passed" : "guard.failed", `${g.guard}: ${g.detail}`);

  const reasons = [
    ...guards.filter((g) => !g.ok).map((g) => `${g.guard}: ${g.detail}`),
    ...(note.suspicious && !opts.ownerApproved ? note.reasons.map((r) => `customer note ${r}`) : []),
  ];
  if (note.suspicious && opts.ownerApproved) logEvent(deps.db, invoice.id, "note.waived", "owner approved despite the note flag; payees still come only from the cost sheet");
  return { order, shares, reasons };
}

/** Hold an order: nothing is paid until the owner approves or rejects it. */
export async function holdOrder(deps: AgentDeps, invoice: Invoice, reasons: string[]): Promise<ProcessResult> {
  const explanation = await explainDecision({ kind: "order.held", reason: reasons.join("; ") }, deps.llm);
  const held = transition(deps.db, invoice.id, invoice.status, "held");
  logEvent(deps.db, invoice.id, "order.held", reasons.join("; "), { reasons, explanation });
  try {
    await deps.onHold?.(held, reasons, explanation);
  } catch (e) {
    logEvent(deps.db, invoice.id, "notify.failed", e instanceof Error ? e.message : String(e));
  }
  return { invoiceId: invoice.id, status: "held", reasons };
}

/**
 * Process one paid invoice: run every check, and hold it if anything is flagged.
 * Returns "ready" when the order may be settled.
 */
export async function processInvoice(deps: AgentDeps, invoiceId: string, opts: { ownerApproved?: boolean } = {}): Promise<ProcessResult> {
  const invoice = getInvoice(deps.db, invoiceId);
  if (!invoice) throw new Error(`unknown invoice ${invoiceId}`);
  if (invoice.status !== "paid") return { invoiceId, status: invoice.status, reasons: [`invoice is ${invoice.status}, not paid`] };

  const { reasons } = await checkOrder(deps, invoice, opts);
  if (reasons.length) return holdOrder(deps, invoice, reasons);
  logEvent(deps.db, invoice.id, "order.ready", "all checks passed");
  return { invoiceId, status: "ready", reasons: [] };
}
