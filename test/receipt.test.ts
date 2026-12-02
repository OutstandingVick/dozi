import { test } from "node:test";
import assert from "node:assert/strict";
import type { Address, Hash } from "viem";
import { buildReceipt, verifyReceiptTags } from "../lib/dozi/verbs/receipt";
import { createDoziPublicClient } from "../lib/dozi/clients";
import type { DoziConfig } from "../lib/dozi/config";

const TAG = "celo_ed5ff827b4f9";
/** The code Dozi was assigned and registered with (see .env ATTRIBUTION_TAG). */
const ASSIGNED_TAG = "celo_0fa20309f0d2";
const h = (n: number) => `0x${n.toString(16).padStart(64, "0")}` as Hash;
const TAILOR = "0x1111111111111111111111111111111111111111" as Address;
const RIDER = "0x2222222222222222222222222222222222222222" as Address;
const CLAIMS = "0x3333333333333333333333333333333333333333" as Address;

function sample() {
  return buildReceipt({
    chainId: 42220,
    agent: "0x920F18447a0F97Ac55dA8C8BbcB6e1607B2c40C3",
    claimsContract: CLAIMS,
    attributionTag: TAG,
    decimals: { usdt: 6, cngn: 6 },
    now: new Date("2026-12-01T12:00:00Z"),
    conversion: { swapHash: h(2), approvalHashes: [h(1)], usdtIn: 1_038_409n, cngnReceived: 1_500_000_000n, rate: "1444.517526", rfqId: "rfq_1" },
    payment: {
      orderId: "ORD-001",
      orderIdHash: h(99),
      createHash: h(4),
      approvalHashes: [h(3)],
      total: 1_500_000_000n,
      claims: [
        { claimId: 1n, orderId: h(99), payee: TAILOR, amount: 1_200_000_000n },
        { claimId: 2n, orderId: h(99), payee: RIDER, amount: 300_000_000n },
      ],
    },
    extra: [
      { label: "claim #1 by payee", hash: h(5) },
      { label: "duplicate createClaims (must revert)", hash: h(6), expectRevert: true },
    ],
  });
}

test("receipt lists every tx in order with explorer links and human amounts", async () => {
  const r = sample();
  assert.deepEqual(
    r.transactions.map((t) => t.label),
    [
      "approve USD₮ → Textile reactor",
      "convert USD₮ → cNGN (Textile FX)",
      "approve cNGN → DoziClaims",
      "createClaims",
      "claim #1 by payee",
      "duplicate createClaims (must revert)",
    ],
  );
  assert.equal(r.transactions[1].url, `https://celoscan.io/tx/${h(2)}`);
  assert.equal(r.transactions[5].expectRevert, true);
  assert.equal(r.conversion.usdtIn, "1.038409");
  assert.equal(r.totalCngn, "1500");
  assert.deepEqual(r.payees[1], { address: RIDER, amount: "300", claimId: "2" });
  assert.equal(r.createdAt, "2026-12-01T12:00:00.000Z");
  assert.doesNotThrow(() => JSON.stringify(r)); // no bigints left
});

test("verifyReceiptTags marks each tx and flags any untagged one", async () => {
  const untagged = h(5);
  const verifier = async ({ hash }: { hash: Hash }) => (hash === untagged ? { codes: ["celo_someoneelse"] } : { codes: [TAG] });
  const r = await verifyReceiptTags(sample(), {} as never, verifier);
  assert.equal(r.allTagged, false);
  assert.deepEqual(r.transactions.find((t) => t.hash === untagged)?.tagCheck, { ok: false, codes: ["celo_someoneelse"] });
  assert.ok(r.transactions.filter((t) => t.hash !== untagged).every((t) => t.tagCheck?.ok));
});

test("verifier errors count as untagged instead of crashing", async () => {
  const r = await verifyReceiptTags(sample(), {} as never, async () => {
    throw new Error("rpc down");
  });
  assert.equal(r.allTagged, false);
  assert.ok(r.transactions.every((t) => t.tagCheck?.ok === false));
});

test("real verifyTx confirms the tag on Dozi's ERC-8004 registration tx", { timeout: 30_000 }, async () => {
  const client = createDoziPublicClient({ CHAIN_ID: 42220 } as DoziConfig);
  const registration = "0x3eb679d20a3965506c2305c1aa8633537f464df189dc5b941729dc41d4409416" as Hash;
  const base = { ...sample(), attributionTag: ASSIGNED_TAG };
  const r = await verifyReceiptTags({ ...base, transactions: [{ label: "ERC-8004 register", hash: registration, url: "" }] }, client);
  assert.equal(r.allTagged, true);
  assert.ok(r.transactions[0].tagCheck?.codes.includes(ASSIGNED_TAG));
});
