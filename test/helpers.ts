import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { openDb, type Db } from "../lib/dozi/store/db";
import { createProduct } from "../lib/dozi/store/products";

export const TAILOR = "0x84aF458CD8F79503ececc815F157208503fc6436" as const;
export const RIDER = "0x5e632721C8fC55036CA1668f8E12135AF425Ab3b" as const;
export const STRANGER = "0x9f9f9f9f9f9f9f9f9f9f9f9f9f9f9f9f9f9f9f9f" as const;

/**
 * A fresh store per test. DOZI_TEST_STORE=file runs the suite against a real libSQL file on disk
 * (closest to the hosted path); the default is in-memory.
 */
export async function testDb(): Promise<Db> {
  if (process.env.DOZI_TEST_STORE === "file") return openDb(`file:${join(mkdtempSync(join(tmpdir(), "dozi-test-")), "dozi.db")}`);
  return openDb(":memory:");
}

export async function seededDb(): Promise<{ db: Db; productId: string }> {
  const db = await testDb();
  const p = await createProduct(db, {
    id: "ankara-two-piece",
    name: "Ankara two-piece",
    priceUsdt: "1.20",
    costSheet: [
      { payeeLabel: "tailor", payeeAddress: TAILOR, ngnAmount: "1200" },
      { payeeLabel: "rider", payeeAddress: RIDER, ngnAmount: "300" },
    ],
  });
  return { db, productId: p.id };
}

import type { Address, Hash, Hex } from "viem";
import type { Executor, SettleDeps } from "../lib/dozi/agent";
import type { ReadClaims } from "../lib/dozi/doziClaims";
import { orderIdToBytes32 } from "../lib/dozi/doziClaims";
import { envReferenceRate } from "../lib/dozi/guards";

export const hash = (n: number) => `0x${n.toString(16).padStart(64, "0")}` as Hash;

/** In-memory DoziClaims: allowlist + orderPaid. */
export function fakeClaims(allowlist: Address[] = [TAILOR, RIDER], paid: string[] = []): ReadClaims & { markPaid(id: string): void } {
  const allowed = new Set(allowlist.map((a) => a.toLowerCase()));
  const paidIds = new Set<Hex>(paid.map(orderIdToBytes32));
  return {
    isPayee: async (a) => allowed.has(a.toLowerCase()),
    orderPaid: async (id) => paidIds.has(id),
    markPaid: (id) => paidIds.add(orderIdToBytes32(id)),
  };
}

/** Fake executor that records calls. `fail` makes a step throw. */
export function fakeExec(opts: { rate?: string; fail?: "quote" | "convert" | "pay"; claims?: ReturnType<typeof fakeClaims> } = {}) {
  const calls: string[] = [];
  const exec: Executor = {
    quote: async (cngnOut) => {
      calls.push("quote");
      if (opts.fail === "quote") throw new Error("no makers online");
      return { usdtIn: 1_041_700n, cngnOut, feeUsdt: 208n, rate: opts.rate ?? "1439.95", expiresAt: Date.now() + 60_000, firm: { rfqId: "rfq", claimToken: "c", reactor: "0xa9AA0a64769cBed4d3B1Ceb4Df01CdE915C235b3", approval: {} as never, swap: {} as never } };
    },
    cancel: async () => void calls.push("cancel"),
    convert: async (q) => {
      calls.push("convert");
      if (opts.fail === "convert") throw Object.assign(new Error("swap reverted"), { hash: hash(9) });
      return { swapHash: hash(2), approvalHashes: [hash(1)], usdtIn: q.usdtIn, cngnReceived: q.cngnOut, rate: q.rate, rfqId: "rfq" };
    },
    pay: async (orderId, shares) => {
      calls.push("pay");
      if (opts.fail === "pay") throw new Error("ERC20: insufficient allowance");
      opts.claims?.markPaid(orderId);
      return { orderId, orderIdHash: orderIdToBytes32(orderId), createHash: hash(4), approvalHashes: [hash(3)], total: shares.reduce((s, p) => s + p.amount, 0n), claims: shares.map((s, i) => ({ claimId: BigInt(i + 1), orderId: orderIdToBytes32(orderId), payee: s.address, amount: s.amount })) };
    },
    receipt: async (conversion, payment) => {
      calls.push("receipt");
      return { version: 1, orderId: payment.orderId, orderIdHash: payment.orderIdHash, chainId: 42220, agent: TAILOR, claimsContract: TAILOR, attributionTag: "celo_0fa20309f0d2", createdAt: "", conversion: { rfqId: conversion.rfqId, usdtIn: "1.0417", cngnReceived: "1500", rate: conversion.rate }, payees: [], totalCngn: "1500", transactions: [], allTagged: true };
    },
  };
  return { exec, calls };
}

export function agentDeps(db: Db, over: Partial<SettleDeps> & { claims?: ReturnType<typeof fakeClaims> } = {}): SettleDeps & { held: string[] } {
  const held: string[] = [];
  const claims = over.claims ?? fakeClaims();
  return {
    db,
    llm: null,
    claims,
    decimals: { usdt: 6, cngn: 6 },
    exec: fakeExec({ claims }).exec,
    referenceRate: envReferenceRate("1444.5"),
    maxRateBps: 150,
    onHold: (inv) => void held.push(inv.id),
    held,
    ...over,
  };
}
