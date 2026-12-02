import { test } from "node:test";
import assert from "node:assert/strict";
import { publicReceipt } from "../lib/dozi/publicReceipt";
import { createInvoice, transition } from "../lib/dozi/store/invoices";
import { RIDER, seededDb, TAILOR } from "./helpers";

test("public receipt: settled orders only, makers by label, no addresses", async () => {
  const { db, productId } = await seededDb();
  const inv = await createInvoice(db, productId);
  assert.equal(await publicReceipt(db, inv.id), undefined); // not settled yet
  await transition(db, inv.id, "open", "paid", { payTxHash: "0x" + "aa".repeat(32) });
  await transition(db, inv.id, "paid", "settled", {
    orderId: inv.id,
    receipt: {
      claimsContract: "0x2222222222222222222222222222222222222222",
      conversion: { usdtIn: "1.0417", cngnReceived: "1500", rate: "1439.95" },
      payees: [{ address: TAILOR, amount: "1200", claimId: "1" }, { address: RIDER, amount: "300", claimId: "2" }],
      totalCngn: "1500",
      createdAt: "",
      transactions: [{ label: "createClaims", hash: "0x" + "bb".repeat(32), url: "u", tagCheck: { ok: true, codes: ["celo_0fa20309f0d2"] } }],
      allTagged: true,
    },
  });
  // RPC is pointed at a dead port so claim status degrades to "unavailable" instead of failing.
  const r = (await publicReceipt(db, inv.id, { rpcUrl: "http://127.0.0.1:9" }))!;
  assert.equal(r.product, "Ankara two-piece");
  assert.deepEqual(r.makers.map((m) => [m.label, m.naira, m.claimed]), [["Maker 1", "1200", null], ["Maker 2", "300", null]]);
  assert.equal(r.transactions[0].label, "customer payment (USD₮)");
  assert.equal(r.transactions[0].doziSent, false);
  assert.equal(r.transactions[1].tagged, true);
  assert.equal(r.allTagged, true);
  const json = JSON.stringify(r);
  assert.ok(!json.includes(TAILOR) && !json.includes(RIDER), "receipt must not expose maker addresses");
});

test("gasless claim txs are verified live and a missing tag shows up", async () => {
  const { db, productId } = await seededDb();
  const inv = await createInvoice(db, productId);
  await transition(db, inv.id, "open", "paid");
  const contract = "0x2222222222222222222222222222222222222222";
  await transition(db, inv.id, "paid", "settled", {
    orderId: inv.id,
    receipt: {
      claimsContract: contract,
      attributionTag: "celo_0fa20309f0d2",
      conversion: { usdtIn: "1", cngnReceived: "1500", rate: "1440" },
      payees: [{ address: TAILOR, amount: "1200", claimId: "1" }, { address: RIDER, amount: "300", claimId: "2" }],
      totalCngn: "1500",
      createdAt: "",
      transactions: [{ label: "createClaims", hash: "0x01", url: "u", tagCheck: { ok: true, codes: ["celo_0fa20309f0d2"] } }],
    },
  });
  await db.run("INSERT INTO relays (contract, claim_id, status, tx_hash) VALUES (?, '1', 'confirmed', '0xaa'), (?, '2', 'confirmed', '0xbb')", [contract, contract]);
  const r = (await publicReceipt(db, inv.id, { rpcUrl: "http://127.0.0.1:9", verify: async (h) => (h === "0xaa" ? ["celo_0fa20309f0d2"] : []) }))!;
  const claims = r.transactions.filter((t) => t.label.startsWith("claim #"));
  assert.deepEqual(claims.map((c) => [c.label, c.tagged]), [["claim #1 (gasless, relayed)", true], ["claim #2 (gasless, relayed)", false]]);
  assert.equal(r.allTagged, false);
});
