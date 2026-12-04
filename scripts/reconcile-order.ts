/**
 * Mark a failed order settled when its createClaims already landed on-chain
 * (e.g. a store write lagged behind the chain). Reads only: verifies orderPaid and the recorded
 * swap + createClaims, builds the tagged receipt, then records the settlement. Sends no transaction.
 *   npx tsx scripts/reconcile-order.ts <invoiceId>
 */
import "dotenv/config";
import { loadConfig } from "../lib/dozi/config";
import { openDb, eventsFor, logEvent } from "../lib/dozi/store/db";
import { getInvoice, transition } from "../lib/dozi/store/invoices";
import { recordedConversion } from "../lib/dozi/agent";
import { liveAgentDeps } from "../lib/dozi/runtime";
import { orderIdToBytes32 } from "../lib/dozi/doziClaims";
import type { Payment } from "../lib/dozi/verbs/pay";

async function main() {
  const invoiceId = process.argv[2];
  if (!invoiceId) throw new Error("usage: reconcile-order.ts <invoiceId>");
  const db = await openDb();
  const inv = await getInvoice(db, invoiceId);
  if (inv?.status !== "failed") throw new Error(`invoice ${invoiceId} is ${inv?.status ?? "unknown"}, not failed`);
  const deps = await liveAgentDeps(loadConfig(), db);
  if (!(await deps.claims.orderPaid(orderIdToBytes32(invoiceId)))) throw new Error("order is not paid on-chain; let the watcher retry it");
  const conversion = await recordedConversion(db, invoiceId);
  const paidEv = (await eventsFor(db, invoiceId)).filter((e) => e.kind === "order.paid").at(-1);
  if (!conversion || !paidEv?.data) throw new Error("no recorded swap or createClaims to reconcile from");
  const raw = JSON.parse(paidEv.data);
  const payment: Payment = { ...raw, total: BigInt(raw.total), claims: raw.claims.map((c: { amount: string; claimId: string }) => ({ ...c, amount: BigInt(c.amount), claimId: BigInt(c.claimId) })) };
  const receipt = await deps.exec.receipt(conversion, payment);
  await transition(db, invoiceId, "failed", "settled", { orderId: invoiceId, receipt });
  await logEvent(db, invoiceId, "order.settled", `reconciled from chain; ${receipt.allTagged ? "every tx carries the attribution tag" : "WARNING: a tx is missing the attribution tag"}`, { allTagged: receipt.allTagged, reconciled: true });
  console.log(JSON.stringify({ invoiceId, allTagged: receipt.allTagged, claims: receipt.payees }, (_, v) => (typeof v === "bigint" ? v.toString() : v), 2));
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
