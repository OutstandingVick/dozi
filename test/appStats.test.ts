import { test } from "node:test";
import assert from "node:assert/strict";
import { appStats, suppliersFrom } from "../lib/dozi/appStats";
import { ago, naira, shortAddr, usd } from "../lib/dozi/format";
import type { OrderView } from "../lib/dozi/orders";

const order = (o: Partial<OrderView>): OrderView => ({
  id: "inv_x", product: "Ankara", status: "open", amountUsdt: "1.1", note: "", payer: null, payTxHash: null,
  createdAt: "2026-12-01T00:00:00Z", updatedAt: "2026-12-01T00:00:00Z", rate: null, cngnTotal: null,
  explanation: null, reasons: [], transactions: [], claims: [], timeline: [], ...o,
});

test("appStats counts statuses and sums settled orders only", () => {
  const s = appStats([
    order({ status: "settled", amountUsdt: "1.1", cngnTotal: "1460", rate: "1450" }),
    order({ status: "settled", amountUsdt: "2", cngnTotal: "2900", rate: "1460", createdAt: "2026-12-03T00:00:00Z" }),
    order({ status: "held", amountUsdt: "5" }),
    order({ status: "failed" }),
    order({ status: "open" }),
  ]);
  assert.equal(s.total, 5);
  assert.equal(s.byStatus.settled, 2);
  assert.equal(s.needsAttention, 2);
  assert.equal(s.usdtIn.toFixed(2), "3.10");
  assert.equal(s.ngnOut, 4360);
  assert.equal(s.avgRate, 1455);
  assert.equal(s.lastOrderAt, "2026-12-03T00:00:00Z");
});

test("appStats on no orders", () => {
  const s = appStats([]);
  assert.equal(s.total, 0);
  assert.equal(s.avgRate, null);
  assert.equal(s.lastOrderAt, null);
});

test("suppliersFrom merges a payee across products", () => {
  const rows = suppliersFrom([
    { id: "a", name: "A", costSheet: [{ payeeLabel: "tailor", payeeAddress: "0xAbC", ngnAmount: "1000" }] },
    { id: "b", name: "B", costSheet: [{ payeeLabel: "tailor", payeeAddress: "0xabc", ngnAmount: "500" }, { payeeLabel: "rider", payeeAddress: "0xdef", ngnAmount: "200" }] },
  ]);
  assert.equal(rows.length, 2);
  const tailor = rows.find((r) => r.labels.includes("tailor"))!;
  assert.deepEqual(tailor.products, ["A", "B"]);
  assert.equal(tailor.ngnPerRun, 1500);
});

test("format helpers", () => {
  assert.equal(naira(1460), "₦1,460");
  assert.equal(naira(null), "—");
  assert.equal(usd("1.1"), "$1.10");
  assert.equal(shortAddr("0x170f9de9FEeeEDAdc8497fa461bF5048FE2C25Ec"), "0x170f…25Ec");
  const now = Date.parse("2026-12-05T12:00:00Z");
  assert.equal(ago("2026-12-05T11:59:30Z", now), "just now");
  assert.equal(ago("2026-12-05T11:30:00Z", now), "30 min ago");
  assert.equal(ago("2026-12-05 09:00:00", now), "3 h ago");
  assert.equal(ago("2026-11-01T00:00:00Z", now), "2026-11-01");
});
