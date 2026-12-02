import { test } from "node:test";
import assert from "node:assert/strict";
import { createInvoice, findOpenByAmount, getInvoice, InvoiceError, MAX_DUST, transition } from "../lib/dozi/store/invoices";
import { createProduct, getProduct } from "../lib/dozi/store/products";
import { seededDb, TAILOR } from "./helpers";

test("invoice amount is price plus 1-99 atomic dust", async () => {
  const { db, productId } = await seededDb();
  const inv = await createInvoice(db, productId, "Size M please");
  assert.ok(inv.amountAtomic > 1_200_000n && inv.amountAtomic <= 1_200_000n + MAX_DUST, String(inv.amountAtomic));
  assert.equal(inv.status, "open");
  assert.equal(inv.customerNote, "Size M please");
});

test("all open invoices get distinct amounts, and the 100th is refused", async () => {
  const { db, productId } = await seededDb();
  const amounts = new Set<bigint>();
  for (let i = 0; i < Number(MAX_DUST); i++) amounts.add((await createInvoice(db, productId)).amountAtomic);
  assert.equal(amounts.size, Number(MAX_DUST));
  await assert.rejects(async () => await createInvoice(db, productId), /unique amounts/);
});

test("a settled invoice frees its amount for reuse, and lookup finds only open ones", async () => {
  const { db, productId } = await seededDb();
  const inv = await createInvoice(db, productId);
  assert.equal((await findOpenByAmount(db, inv.amountAtomic))?.id, inv.id);
  await transition(db, inv.id, "open", "paid", { payTxHash: "0xABC", payer: TAILOR });
  assert.equal(await findOpenByAmount(db, inv.amountAtomic), undefined);
  assert.equal((await getInvoice(db, inv.id))?.payTxHash, "0xabc");
});

test("status transitions are enforced", async () => {
  const { db, productId } = await seededDb();
  const inv = await createInvoice(db, productId);
  await assert.rejects(async () => await transition(db, inv.id, "open", "settled"), InvoiceError);
  await transition(db, inv.id, "open", "paid");
  await assert.rejects(async () => await transition(db, inv.id, "open", "paid"), /is not open/); // already moved
  await transition(db, inv.id, "paid", "held");
  await transition(db, inv.id, "held", "rejected");
  await assert.rejects(async () => await transition(db, inv.id, "rejected", "paid"), /invalid transition/);
});

test("the same payment tx cannot pay two invoices", async () => {
  const { db, productId } = await seededDb();
  const a = await createInvoice(db, productId);
  const b = await createInvoice(db, productId);
  await transition(db, a.id, "open", "paid", { payTxHash: "0x1" });
  await assert.rejects(async () => await transition(db, b.id, "open", "paid", { payTxHash: "0x1" }), /UNIQUE/);
});

test("products validate their cost sheet", async () => {
  const { db } = await seededDb();
  assert.equal((await getProduct(db, "ankara-two-piece"))?.costSheet.length, 2);
  await assert.rejects(async () => await createProduct(db, { name: "x", priceUsdt: "1", costSheet: [{ payeeLabel: "a", payeeAddress: "0xnope" as never, ngnAmount: "1" }] }));
  await assert.rejects(async () =>
    await createProduct(db, {
      name: "x",
      priceUsdt: "1",
      costSheet: [
        { payeeLabel: "a", payeeAddress: TAILOR, ngnAmount: "1" },
        { payeeLabel: "a", payeeAddress: TAILOR, ngnAmount: "1" },
      ],
    }),
  );
  await assert.rejects(async () => await createInvoice(db, "missing"), /unknown product/);
});

test("updateProduct changes price and cost sheet but keeps open invoice amounts", async () => {
  const { updateProduct } = await import("../lib/dozi/store/products");
  const { db, productId } = await seededDb();
  const inv = await createInvoice(db, productId);
  const p = await updateProduct(db, productId, { name: "Ankara set", priceUsdt: "2.50", costSheet: [{ payeeLabel: "tailor", payeeAddress: TAILOR, ngnAmount: "2400" }] });
  assert.equal(p.priceUsdt, "2.50");
  assert.equal(p.costSheet.length, 1);
  assert.equal((await getInvoice(db, inv.id))!.amountAtomic, inv.amountAtomic);
  await assert.rejects(updateProduct(db, "missing", { name: "x", priceUsdt: "1", costSheet: p.costSheet }), /unknown product/);
});
