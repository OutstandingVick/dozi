/**
 * Re-point one open invoice at a payment that arrived short (e.g. exchange withdrawal fee),
 * then rewind the watcher cursor so the next `npm run watch` matches and settles it.
 * Stop the watcher first. Usage: tsx scripts/rematch-payment.ts <invoiceId> <txHash> <atomicAmount> <block> [ngnForPayee]
 * Data only: moves no funds. The watcher does the payout under the usual guards.
 */
import "dotenv/config";
import { openDb, kvSet } from "../lib/dozi/store/db";
import { getProduct, updateProduct } from "../lib/dozi/store/products";
import { getInvoice } from "../lib/dozi/store/invoices";

async function main() {
  const [invoiceId, txHash, atomic, block, ngn] = process.argv.slice(2);
  if (!invoiceId || !txHash || !atomic || !block) throw new Error("usage: <invoiceId> <txHash> <atomicAmount> <block> [ngn]");
  const db = await openDb();
  const inv = await getInvoice(db, invoiceId);
  if (!inv || inv.status !== "open") throw new Error(`invoice ${invoiceId} is not open`);
  const clash = await db.get("SELECT id FROM invoices WHERE status = 'open' AND amount_atomic = ? AND id != ?", [atomic, invoiceId]);
  if (clash) throw new Error(`another open invoice already uses ${atomic}`);
  if (ngn) {
    const p = (await getProduct(db, inv.productId))!;
    await updateProduct(db, p.id, { name: p.name, priceUsdt: p.priceUsdt, costSheet: p.costSheet.map((l) => ({ ...l, ngnAmount: ngn })) });
  }
  await db.run("UPDATE invoices SET amount_atomic = ? WHERE id = ?", [atomic, invoiceId]);
  await db.run("DELETE FROM events WHERE kind = 'transfer.unmatched' AND json_extract(data, '$.txHash') = ?", [txHash]);
  await kvSet(db, "watcher.lastBlock", String(Number(block) - 1));
  console.log(`invoice ${invoiceId} now expects ${atomic} atomic USD₮; cursor at ${Number(block) - 1}. Start the watcher: npm run watch`);
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
