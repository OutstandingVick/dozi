import { test } from "node:test";
import assert from "node:assert/strict";
import { createInvoice, findOpenByAmount, getInvoice, InvoiceError, MAX_DUST, transition } from "../lib/dozi/store/invoices";
import { createProduct, getProduct } from "../lib/dozi/store/products";
import { seededDb, TAILOR } from "./helpers";

test("invoice amount is price plus 1-99 atomic dust", () => {
  const { db, productId } = seededDb();
  const inv = createInvoice(db, productId, "Size M please");
  assert.ok(inv.amountAtomic > 1_200_000n && inv.amountAtomic <= 1_200_000n + MAX_DUST, String(inv.amountAtomic));
  assert.equal(inv.status, "open");
  assert.equal(inv.customerNote, "Size M please");
});

test("all open invoices get distinct amounts, and the 100th is refused", () => {
  const { db, productId } = seededDb();
  const amounts = new Set<bigint>();
  for (let i = 0; i < Number(MAX_DUST); i++) amounts.add(createInvoice(db, productId).amountAtomic);
  assert.equal(amounts.size, Number(MAX_DUST));
  assert.throws(() => createInvoice(db, productId), /unique amounts/);
});

test("a settled invoice frees its amount for reuse, and lookup finds only open ones", () => {
  const { db, productId } = seededDb();
  const inv = createInvoice(db, productId);
  assert.equal(findOpenByAmount(db, inv.amountAtomic)?.id, inv.id);
  transition(db, inv.id, "open", "paid", { payTxHash: "0xABC", payer: TAILOR });
  assert.equal(findOpenByAmount(db, inv.amountAtomic), undefined);
  assert.equal(getInvoice(db, inv.id)?.payTxHash, "0xabc");
});

test("status transitions are enforced", () => {
  const { db, productId } = seededDb();
  const inv = createInvoice(db, productId);
  assert.throws(() => transition(db, inv.id, "open", "settled"), InvoiceError);
  transition(db, inv.id, "open", "paid");
  assert.throws(() => transition(db, inv.id, "open", "paid"), /is not open/); // already moved
  transition(db, inv.id, "paid", "held");
  transition(db, inv.id, "held", "rejected");
  assert.throws(() => transition(db, inv.id, "rejected", "paid"), /invalid transition/);
});

test("the same payment tx cannot pay two invoices", () => {
  const { db, productId } = seededDb();
  const a = createInvoice(db, productId);
  const b = createInvoice(db, productId);
  transition(db, a.id, "open", "paid", { payTxHash: "0x1" });
  assert.throws(() => transition(db, b.id, "open", "paid", { payTxHash: "0x1" }), /UNIQUE/);
});

test("products validate their cost sheet", () => {
  const { db } = seededDb();
  assert.equal(getProduct(db, "ankara-two-piece")?.costSheet.length, 2);
  assert.throws(() => createProduct(db, { name: "x", priceUsdt: "1", costSheet: [{ payeeLabel: "a", payeeAddress: "0xnope" as never, ngnAmount: "1" }] }));
  assert.throws(() =>
    createProduct(db, {
      name: "x",
      priceUsdt: "1",
      costSheet: [
        { payeeLabel: "a", payeeAddress: TAILOR, ngnAmount: "1" },
        { payeeLabel: "a", payeeAddress: TAILOR, ngnAmount: "1" },
      ],
    }),
  );
  assert.throws(() => createInvoice(db, "missing"), /unknown product/);
});
