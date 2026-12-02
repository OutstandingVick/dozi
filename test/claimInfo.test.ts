import { test } from "node:test";
import assert from "node:assert/strict";
import { findClaimOrder } from "../lib/dozi/claimInfo";
import { createInvoice, transition } from "../lib/dozi/store/invoices";
import { RIDER, seededDb, TAILOR } from "./helpers";

const V2 = "0x2222222222222222222222222222222222222222" as const;

test("a claim id maps back to its order and product, per contract", async () => {
  const { db, productId } = await seededDb();
  const inv = await createInvoice(db, productId);
  await transition(db, inv.id, "open", "paid");
  await transition(db, inv.id, "paid", "settled", {
    orderId: inv.id,
    receipt: { claimsContract: V2, payees: [{ address: TAILOR, amount: "1200", claimId: "7" }, { address: RIDER, amount: "300", claimId: "8" }] },
  });
  assert.deepEqual(await findClaimOrder(db, V2, 8n), { orderId: inv.id, product: "Ankara two-piece" });
  assert.equal(await findClaimOrder(db, V2, 9n), undefined);
  // Same claim number on another contract is a different claim.
  assert.equal(await findClaimOrder(db, "0xd60fd5028fa77f6bbc78f0b644f898417655b969", 8n), undefined);
});
