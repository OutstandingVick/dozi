import { test } from "node:test";
import assert from "node:assert/strict";
import type { Address, Hex } from "viem";
import {
  checkCostSheet,
  checkFundsCover,
  checkNotDuplicate,
  checkPayeesAllowlisted,
  checkRate,
  envReferenceRate,
} from "../lib/dozi";
import { deviationBps } from "../lib/dozi/guards";
import { orderIdToBytes32, type ReadClaims } from "../lib/dozi/doziClaims";
import { parseOrder, type Order } from "../lib/dozi/order";

const TAILOR = "0x1111111111111111111111111111111111111111" as Address;
const RIDER = "0x2222222222222222222222222222222222222222" as Address;
const STRANGER = "0x9999999999999999999999999999999999999999" as Address;

function order(overrides: Partial<Order> = {}): Order {
  return parseOrder({
    orderId: "ORD-001",
    usdtPaid: "2",
    costSheet: [
      { role: "tailor", ngn: "1200" },
      { role: "rider", ngn: "300" },
    ],
    payees: [
      { role: "tailor", address: TAILOR, ngn: "1200" },
      { role: "rider", address: RIDER, ngn: "300" },
    ],
    ...overrides,
  });
}

/** In-memory stand-in for DoziClaims reads. */
function fakeClaims(allowlist: Address[], paid: string[] = []): ReadClaims {
  const allowed = new Set(allowlist.map((a) => a.toLowerCase()));
  const paidIds = new Set<Hex>(paid.map(orderIdToBytes32));
  return { isPayee: async (a) => allowed.has(a.toLowerCase()), orderPaid: async (id) => paidIds.has(id) };
}

// ---- cost sheet ----

test("cost sheet: matching payees pass", async () => {
  assert.equal(checkCostSheet(order(), 6).ok, true);
});

test("cost sheet: inflated share fails", async () => {
  const r = checkCostSheet(order({ payees: [{ role: "tailor", address: TAILOR, ngn: "1250" }, { role: "rider", address: RIDER, ngn: "300" }] }), 6);
  assert.equal(r.ok, false);
  assert.match(r.detail, /tailor.*1250.*1200/);
});

test("cost sheet: injected role not on the sheet fails", async () => {
  const o = order();
  o.payees.push({ role: "consultant", address: STRANGER, ngn: "100" });
  const r = checkCostSheet(o, 6);
  assert.equal(r.ok, false);
  assert.match(r.detail, /consultant/);
});

test("cost sheet: missing role, duplicate role, duplicate address and zero amount fail", async () => {
  assert.match(checkCostSheet(order({ payees: [{ role: "tailor", address: TAILOR, ngn: "1200" }] }), 6).detail, /no payee.*rider/);
  assert.match(
    checkCostSheet(order({ payees: [{ role: "tailor", address: TAILOR, ngn: "1200" }, { role: "tailor", address: RIDER, ngn: "1200" }] }), 6).detail,
    /paid twice/,
  );
  assert.match(
    checkCostSheet(order({ payees: [{ role: "tailor", address: TAILOR, ngn: "1200" }, { role: "rider", address: TAILOR, ngn: "300" }] }), 6).detail,
    /appears twice/,
  );
  const zero = order({ costSheet: [{ role: "tailor", ngn: "0" }], payees: [{ role: "tailor", address: TAILOR, ngn: "0" }] });
  assert.match(checkCostSheet(zero, 6).detail, /zero/);
});

test("funds cover: conversion may not cost more than the buyer paid", async () => {
  assert.equal(checkFundsCover(order(), 1_038_409n, 6).ok, true);
  assert.equal(checkFundsCover(order(), 2_000_000n, 6).ok, true);
  assert.equal(checkFundsCover(order(), 2_000_001n, 6).ok, false);
});

// ---- on-chain reads ----

test("duplicate order is caught before anything is sent", async () => {
  assert.equal((await checkNotDuplicate(fakeClaims([], []), "ORD-001")).ok, true);
  const r = await checkNotDuplicate(fakeClaims([], ["ORD-001"]), "ORD-001");
  assert.equal(r.ok, false);
  assert.match(r.detail, /already paid/);
});

test("injected unknown payee fails the allowlist guard and is named", async () => {
  const claims = fakeClaims([TAILOR, RIDER]);
  assert.equal((await checkPayeesAllowlisted(claims, [TAILOR, RIDER])).ok, true);
  const r = await checkPayeesAllowlisted(claims, [TAILOR, STRANGER, RIDER]);
  assert.equal(r.ok, false);
  assert.match(r.detail, new RegExp(STRANGER));
  assert.doesNotMatch(r.detail, new RegExp(TAILOR));
});

// ---- FX rate ----

test("deviation is measured in basis points either side of the reference", async () => {
  assert.equal(deviationBps("1444.52", "1444.52"), 0n);
  assert.equal(deviationBps("1458.9652", "1444.52"), 100n);
  assert.equal(deviationBps("1430.0748", "1444.52"), 100n);
  assert.equal(deviationBps("1430.0747", "1444.52"), 101n); // rounds up, never under-reports
});

test("rate guard passes within the limit and fails outside it", async () => {
  const ref = envReferenceRate("1444.52");
  assert.equal((await checkRate("1440", ref, 150)).ok, true);
  const r = await checkRate("1300", ref, 150);
  assert.equal(r.ok, false);
  assert.match(r.detail, /above the 150 bps limit/);
});

test("rate guard fails closed with no reference rate", async () => {
  const r = await checkRate("1444.52", envReferenceRate(undefined), 150);
  assert.equal(r.ok, false);
  assert.match(r.detail, /no reference rate/);
});
