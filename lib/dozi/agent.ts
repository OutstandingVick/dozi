import { formatUnits, parseUnits, type Address } from "viem";
import { convert, pay, quote, receipt, type Conversion, type PayeeShare, type Payment, type Quote, type Receipt } from "./index";
import type { DoziPublicClient, TaggedWalletClient } from "./clients";
import type { ChainId } from "./config";
import type { TextileClient } from "./textile";
import { checkCostSheet, checkFundsCover, checkMarketRate, checkNotDuplicate, checkPayeesAllowlisted, type GuardResult, type MarketRateResult, type ReferenceRateSource } from "./guards";
import type { RateReference } from "./rates";
import type { ReadClaims } from "./doziClaims";
import { analyzeNote } from "./llm/analyzeNote";
import type { LlmClient } from "./llm/client";
import { explainDecision } from "./llm/explainDecision";
import { parseOrder, payeeShares, type Order } from "./order";
import { eventsFor, logEvent, type Db } from "./store/db";
import { ownerApproved } from "./decisions";
import { getInvoice, listInvoices, transition, type Invoice, type InvoiceStatus } from "./store/invoices";
import { getProduct, type Product } from "./store/products";
import type { Decimals } from "./verbs/quote";
import type { ReceiptRateCheck } from "./verbs/receipt";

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
  /** Called after an order settles (e.g. to send claim links). Must not throw. */
  onSettled?: (invoice: Invoice, receipt: Receipt) => Promise<void> | void;
};

export type ProcessResult = { invoiceId: string; status: InvoiceStatus | "ready"; reasons: string[]; order?: Order; shares?: ReturnType<typeof payeeShares> };

/**
 * Checks that decide whether an order may be paid. Rule-based guards and the note check run
 * on every attempt; an owner approval only waives the note flag, never a guard.
 */
export async function checkOrder(deps: AgentDeps, invoice: Invoice, opts: { ownerApproved?: boolean } = {}) {
  const product = await getProduct(deps.db, invoice.productId);
  if (!product) throw new Error(`invoice ${invoice.id}: unknown product ${invoice.productId}`);
  const order = buildOrder(invoice, product, deps.decimals.usdt);
  const shares = payeeShares(order, deps.decimals.cngn);

  const note = await analyzeNote(invoice.customerNote, deps.llm);
  await logEvent(deps.db, invoice.id, note.suspicious ? "note.flagged" : "note.clean", note.suspicious ? note.reasons.join("; ") : "note has no payment instructions", note);

  // Invoices carry the price plus sub-cent dust. If the product's price moved since, its cost sheet
  // may have too, so the order is no longer the one the customer paid for.
  const priced = parseUnits(product.priceUsdt, deps.decimals.usdt);
  const dust = invoice.amountAtomic - priced;
  const priceGuard: GuardResult = dust >= 0n && dust < 10n ** BigInt(Math.max(deps.decimals.usdt - 2, 0))
    ? { guard: "product-unchanged", ok: true, detail: `invoice matches the current price ${product.priceUsdt}` }
    : { guard: "product-unchanged", ok: false, detail: `product price is now ${product.priceUsdt}; the invoice was for a different price, so its cost sheet may have changed` };

  const guards: GuardResult[] = [
    priceGuard,
    checkCostSheet(order, deps.decimals.cngn),
    await checkNotDuplicate(deps.claims, order.orderId),
    await checkPayeesAllowlisted(deps.claims, shares.map((s) => s.address)),
  ];
  for (const g of guards) await logEvent(deps.db, invoice.id, g.ok ? "guard.passed" : "guard.failed", `${g.guard}: ${g.detail}`);

  const reasons = [
    ...guards.filter((g) => !g.ok).map((g) => `${g.guard}: ${g.detail}`),
    ...(note.suspicious && !opts.ownerApproved ? note.reasons.map((r) => `customer note ${r}`) : []),
  ];
  if (note.suspicious && opts.ownerApproved) await logEvent(deps.db, invoice.id, "note.waived", "owner approved despite the note flag; payees still come only from the cost sheet");
  return { order, shares, reasons };
}

/** Hold an order: nothing is paid until the owner approves or rejects it. */
export async function holdOrder(deps: AgentDeps, invoice: Invoice, reasons: string[]): Promise<ProcessResult> {
  const explanation = await explainDecision({ kind: "order.held", reason: reasons.join("; ") }, deps.llm);
  const held = await transition(deps.db, invoice.id, invoice.status, "held");
  await logEvent(deps.db, invoice.id, "order.held", reasons.join("; "), { reasons, explanation });
  try {
    await deps.onHold?.(held, reasons, explanation);
  } catch (e) {
    await logEvent(deps.db, invoice.id, "notify.failed", e instanceof Error ? e.message : String(e));
  }
  return { invoiceId: invoice.id, status: "held", reasons };
}

/**
 * Process one paid invoice: run every check, and hold it if anything is flagged.
 * Returns "ready" when the order may be settled.
 */
export async function processInvoice(deps: AgentDeps, invoiceId: string, opts: { ownerApproved?: boolean } = {}): Promise<ProcessResult> {
  const invoice = await getInvoice(deps.db, invoiceId);
  if (!invoice) throw new Error(`unknown invoice ${invoiceId}`);
  if (invoice.status !== "paid") return { invoiceId, status: invoice.status, reasons: [`invoice is ${invoice.status}, not paid`] };

  const approved = opts.ownerApproved ?? (await ownerApproved(deps.db, invoice.id));
  const { order, shares, reasons } = await checkOrder(deps, invoice, { ownerApproved: approved });
  if (reasons.length) return holdOrder(deps, invoice, reasons);
  await logEvent(deps.db, invoice.id, "order.ready", "all checks passed");
  return { invoiceId, status: "ready", reasons: [], order, shares };
}

// ---------------------------------------------------------------------------------------------
// Settlement: quote -> convert -> pay -> receipt, through the four verbs only.
// ---------------------------------------------------------------------------------------------

/** The money-moving side, as four calls. The real one wraps lib/dozi's verbs; tests fake it. */
export type Executor = {
  quote(cngnOut: bigint): Promise<Quote>;
  cancel(q: Quote): Promise<void>;
  convert(q: Quote): Promise<Conversion>;
  pay(orderId: string, shares: PayeeShare[]): Promise<Payment>;
  receipt(conversion: Conversion, payment: Payment): Promise<Receipt>;
};

export type SettleDeps = AgentDeps & {
  exec: Executor;
  referenceRate: ReferenceRateSource;
  maxRateBps: number;
  /** Wait before the single re-quote when the first firm quote is outside the band. Default 5 s. */
  requoteDelayMs?: number;
};

/** What the FX guard saw, stored on the receipt. */
export type RateCheck = ReceiptRateCheck;

async function referenceFor(src: ReferenceRateSource, cngnOut: bigint): Promise<RateReference | undefined> {
  if (src.reference) return src.reference(cngnOut);
  const v = await src.ngnPerUsdt();
  return v ? { ngnPerUsdt: v, sources: [{ name: src.name, rate: v }], failed: [], fallback: false, at: Date.now() } : undefined;
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

const errMsg = (e: unknown) => (e instanceof Error ? e.message.split("\n")[0] : String(e));

/** Settle a ready order. Every step is logged; a failure after conversion is recoverable (see resumeOrder). */
export async function settleOrder(deps: SettleDeps, invoiceId: string, opts: { ownerApproved?: boolean } = {}): Promise<ProcessResult> {
  const checked = await processInvoice(deps, invoiceId, opts);
  if (checked.status !== "ready" || !checked.order || !checked.shares) return checked;
  const invoice = (await getInvoice(deps.db, invoiceId))!;
  const { order, shares } = checked;
  const cngnOut = shares.reduce((s, p) => s + p.amount, 0n);

  const firmQuote = async (): Promise<Quote | ProcessResult> => {
    try {
      const q = await deps.exec.quote(cngnOut);
      await logEvent(deps.db, invoiceId, "order.quoted", `${q.usdtIn} atomic USD₮ -> ${q.cngnOut} atomic cNGN at ${q.rate}`, { usdtIn: q.usdtIn, cngnOut: q.cngnOut, rate: q.rate });
      return q;
    } catch (e) {
      await transition(deps.db, invoiceId, "paid", "failed");
      await logEvent(deps.db, invoiceId, "order.failed", `quote failed: ${errMsg(e)}`);
      return { invoiceId, status: "failed", reasons: [errMsg(e)] };
    }
  };
  const isQuote = (x: Quote | ProcessResult): x is Quote => "usdtIn" in x;

  const first = await firmQuote();
  if (!isQuote(first)) return first;
  let q = first;
  // Spend only this order's own payment, never other customers' money in the wallet.
  if (q.usdtIn > invoice.amountAtomic) {
    await deps.exec.cancel(q).catch(() => undefined);
    await transition(deps.db, invoiceId, "paid", "failed");
    await logEvent(deps.db, invoiceId, "order.failed", `quote needs ${q.usdtIn} atomic USD₮ but this order paid ${invoice.amountAtomic}`);
    return { invoiceId, status: "failed", reasons: ["conversion costs more than this order's payment"] };
  }

  // Live market reference. With no live source the env fallback is used, and that is logged.
  const reference = await referenceFor(deps.referenceRate, cngnOut);
  if (!reference) {
    await deps.exec.cancel(q).catch(() => undefined);
    return holdOrder(deps, invoice, [`fx-rate: no reference rate from ${deps.referenceRate.name} and no fallback configured`]);
  }
  if (reference.fallback) {
    await logEvent(deps.db, invoiceId, "rate.reference_fallback", `reference: fallback ${reference.ngnPerUsdt} (no live source answered)`, { reference: "fallback", failed: reference.failed });
  }
  const logRate = (r: MarketRateResult, attempt: number) =>
    logEvent(deps.db, invoiceId, r.ok ? "guard.passed" : "guard.failed", `${r.guard}: ${r.detail}`, {
      attempt,
      quotedRate: q.rate,
      reference: reference.fallback ? "fallback" : "live",
      referenceRate: reference.ngnPerUsdt,
      sources: reference.sources,
      failedSources: reference.failed,
      deviationBps: r.deviationBps,
      maxRateBps: deps.maxRateBps,
    });

  let rate = checkMarketRate(q.rate, reference, deps.maxRateBps);
  await logRate(rate, 1);
  let requoted = false;
  if (!rate.ok) {
    // Re-quote once after a short wait: quotes move, and one bad quote shouldn't hold an order.
    await deps.exec.cancel(q).catch(() => undefined);
    await logEvent(deps.db, invoiceId, "rate.requote", `first quote outside the band; re-quoting in ${deps.requoteDelayMs ?? 5_000} ms`);
    await sleep(deps.requoteDelayMs ?? 5_000);
    const second = await firmQuote();
    if (!isQuote(second)) return second;
    q = second;
    requoted = true;
    rate = checkMarketRate(q.rate, reference, deps.maxRateBps);
    await logRate(rate, 2);
    if (!rate.ok) {
      await deps.exec.cancel(q).catch(() => undefined);
      return holdOrder(deps, invoice, [`${rate.guard}: ${rate.detail}`]);
    }
  }
  const rateCheck: RateCheck = {
    quotedRate: q.rate,
    referenceRate: reference.ngnPerUsdt,
    sources: reference.sources,
    failedSources: reference.failed,
    fallback: reference.fallback,
    deviationBps: rate.deviationBps,
    maxRateBps: deps.maxRateBps,
    requoted,
  };
  await logEvent(deps.db, invoiceId, "rate.checked", rate.detail, rateCheck);

  const funds = checkFundsCover(order, q.usdtIn, deps.decimals.usdt);
  await logEvent(deps.db, invoiceId, funds.ok ? "guard.passed" : "guard.failed", `${funds.guard}: ${funds.detail}`);
  if (!funds.ok) {
    await deps.exec.cancel(q).catch(() => undefined);
    return holdOrder(deps, invoice, [`${funds.guard}: ${funds.detail}`]);
  }

  let conversion: Conversion;
  try {
    conversion = await deps.exec.convert(q);
  } catch (e) {
    await transition(deps.db, invoiceId, "paid", "failed");
    await logEvent(deps.db, invoiceId, "order.failed", `convert failed: ${errMsg(e)}`, { stage: "convert", hash: (e as { hash?: string }).hash });
    return { invoiceId, status: "failed", reasons: [errMsg(e)] };
  }
  await logEvent(deps.db, invoiceId, "order.converted", `swap ${conversion.swapHash}`, conversion);

  return finishOrder(deps, invoiceId, "paid", conversion, shares, rateCheck);
}

/** pay + receipt after a successful conversion. Shared by settle and resume. */
async function finishOrder(deps: SettleDeps, invoiceId: string, from: "paid" | "failed", conversion: Conversion, shares: PayeeShare[], rateCheck?: RateCheck): Promise<ProcessResult> {
  let payment: Payment;
  try {
    payment = await deps.exec.pay(invoiceId, shares);
  } catch (e) {
    if (from === "paid") await transition(deps.db, invoiceId, "paid", "failed");
    await logEvent(deps.db, invoiceId, "order.failed", `pay failed after conversion: ${errMsg(e)}`, { stage: "pay", swapHash: conversion.swapHash });
    return { invoiceId, status: "failed", reasons: [errMsg(e)] };
  }
  await logEvent(deps.db, invoiceId, "order.paid", `createClaims ${payment.createHash}`, payment);

  const base = await deps.exec.receipt(conversion, payment);
  const receipt: Receipt = rateCheck ? { ...base, rateCheck } : base;
  const settled = await transition(deps.db, invoiceId, from, "settled", { orderId: invoiceId, receipt });
  await logEvent(deps.db, invoiceId, "order.settled", receipt.allTagged ? "settled; every tx carries the attribution tag" : "settled; WARNING: a tx is missing the attribution tag", {
    allTagged: receipt.allTagged,
    explanation: await explainDecision({ kind: "order.settled", reason: "settled" }, deps.llm),
  });
  try {
    await deps.onSettled?.(settled, receipt);
  } catch (e) {
    await logEvent(deps.db, invoiceId, "notify.failed", e instanceof Error ? e.message : String(e));
  }
  return { invoiceId, status: "settled", reasons: [] };
}

/** Settle every paid invoice, oldest first. */
export async function runAgent(deps: SettleDeps): Promise<ProcessResult[]> {
  const paid = (await listInvoices(deps.db, "paid")).reverse();
  const results: ProcessResult[] = [];
  for (const inv of paid) results.push(await settleOrder(deps, inv.id));
  return results;
}

/** The real executor: lib/dozi's four verbs with Dozi's tagged clients. */
export function verbExecutor(ctx: {
  publicClient: DoziPublicClient;
  walletClient: TaggedWalletClient;
  textile: TextileClient;
  chainId: ChainId;
  claimsAddress: Address;
  attributionTag: string;
  decimals: Decimals;
}): Executor {
  return {
    quote: (cngnOut) => quote({ textile: ctx.textile, chainId: ctx.chainId, cngnOut, decimals: ctx.decimals, account: ctx.walletClient.account }),
    cancel: async (q) => {
      if (q.firm) await ctx.textile.cancel(q.firm.rfqId, q.firm.claimToken);
    },
    convert: (q) => convert({ publicClient: ctx.publicClient, walletClient: ctx.walletClient, textile: ctx.textile, quote: q }),
    pay: (orderId, payees) => pay({ publicClient: ctx.publicClient, walletClient: ctx.walletClient, claimsAddress: ctx.claimsAddress, orderId, payees }),
    receipt: (conversion, payment) =>
      receipt({
        client: ctx.publicClient,
        chainId: ctx.chainId,
        agent: ctx.walletClient.account.address,
        claimsContract: ctx.claimsAddress,
        attributionTag: ctx.attributionTag,
        decimals: ctx.decimals,
        conversion,
        payment,
      }),
  };
}

// ---------------------------------------------------------------------------------------------
// Recovery: an order that failed after its conversion is finished without a second swap.
// ---------------------------------------------------------------------------------------------

type StoredConversion = Omit<Conversion, "usdtIn" | "cngnReceived"> & { usdtIn: string; cngnReceived: string };

/** The conversion recorded for an invoice, if its swap already happened. */
export async function recordedConversion(db: Db, invoiceId: string): Promise<Conversion | undefined> {
  const ev = (await eventsFor(db, invoiceId)).filter((e) => e.kind === "order.converted").at(-1);
  if (!ev?.data) return undefined;
  const c = JSON.parse(ev.data) as StoredConversion;
  return { ...c, usdtIn: BigInt(c.usdtIn), cngnReceived: BigInt(c.cngnReceived) };
}

/**
 * Retry a failed order. If its swap already landed, skip quote/convert and go straight to
 * pay + receipt with the cNGN already received; otherwise run the whole flow again.
 * Guards run again either way, and DoziClaims still refuses a second payment for the same order.
 */
export async function resumeOrder(deps: SettleDeps, invoiceId: string): Promise<ProcessResult> {
  const invoice = await getInvoice(deps.db, invoiceId);
  if (!invoice) throw new Error(`unknown invoice ${invoiceId}`);
  if (invoice.status !== "failed") return { invoiceId, status: invoice.status, reasons: [`invoice is ${invoice.status}, not failed`] };

  const conversion = await recordedConversion(deps.db, invoiceId);
  if (!conversion) {
    await transition(deps.db, invoiceId, "failed", "paid");
    await logEvent(deps.db, invoiceId, "order.retry", "no conversion happened yet; retrying the whole order");
    return settleOrder(deps, invoiceId);
  }

  const { shares, reasons } = await checkOrder(deps, invoice, { ownerApproved: true });
  // The note was already checked before the swap; here only the on-chain guards matter.
  const blocking = reasons.filter((r) => !r.startsWith("customer note"));
  if (blocking.length) {
    await logEvent(deps.db, invoiceId, "order.resume_blocked", blocking.join("; "));
    return { invoiceId, status: "failed", reasons: blocking };
  }
  const needed = shares.reduce((s, p) => s + p.amount, 0n);
  if (conversion.cngnReceived < needed) {
    await logEvent(deps.db, invoiceId, "order.resume_blocked", `swap received ${conversion.cngnReceived} cNGN, order needs ${needed}`);
    return { invoiceId, status: "failed", reasons: ["conversion does not cover the order"] };
  }
  await logEvent(deps.db, invoiceId, "order.resumed", `resuming after swap ${conversion.swapHash}; no second conversion`);
  const checked = (await eventsFor(deps.db, invoiceId)).filter((e) => e.kind === "rate.checked").at(-1);
  return finishOrder(deps, invoiceId, "failed", conversion, shares, checked?.data ? (JSON.parse(checked.data) as RateCheck) : undefined);
}

/** Retry every failed order. */
export async function resumeFailed(deps: SettleDeps): Promise<ProcessResult[]> {
  const out: ProcessResult[] = [];
  // Only orders whose swap already landed: their cNGN belongs to them. An order that failed before
  // converting has no money set aside, so retrying it would spend whatever the wallet holds,
  // including the next customer's payment. Retry those by hand (scripts/run-order.ts).
  for (const inv of (await listInvoices(deps.db, "failed")).reverse()) {
    if (await recordedConversion(deps.db, inv.id)) out.push(await resumeOrder(deps, inv.id));
  }
  return out;
}
