import { test } from "node:test";
import assert from "node:assert/strict";
import { runAgent } from "../lib/dozi/agent";
import { checkMarketRate } from "../lib/dozi/guards";
import { fxApiSource, liveReferenceRate, median, type LiveRateSource } from "../lib/dozi/rates";
import { eventsFor } from "../lib/dozi/store/db";
import { createInvoice, getInvoice, transition } from "../lib/dozi/store/invoices";
import type { Receipt } from "../lib/dozi/verbs/receipt";
import { agentDeps, fakeExec, seededDb } from "./helpers";

const fixed = (name: string, rate: string): LiveRateSource => ({ name, rate: async () => rate });
const down = (name: string): LiveRateSource => ({ name, rate: async () => { throw new Error("503"); } });
const hang = (name: string): LiveRateSource => ({ name, rate: (_n, signal) => new Promise((_, rej) => signal.addEventListener("abort", () => rej(new Error("aborted")))) });

// ---- reference --------------------------------------------------------------------------------

test("median of two sources is their mean; of three, the middle", () => {
  assert.equal(median(["1400", "1450"]), "1425");
  assert.equal(median(["1500", "1400", "1450"]), "1450");
});

test("live reference uses the median of the sources that answer", async () => {
  const ref = await liveReferenceRate({ sources: [fixed("fx", "1369.025872"), fixed("textile", "1456.421572")] }).reference(1_460_000_000n);
  assert.equal(ref?.ngnPerUsdt, "1412.723722");
  assert.equal(ref?.fallback, false);
  assert.deepEqual(ref?.sources.map((s) => s.name), ["fx", "textile"]);
});

test("a source that times out is dropped after the timeout", async () => {
  const ref = await liveReferenceRate({ sources: [fixed("fx", "1400"), hang("textile")], timeoutMs: 20 }).reference(1n);
  assert.equal(ref?.ngnPerUsdt, "1400");
  assert.match(ref!.failed[0].error, /timed out after 20ms/);
});

test("all sources down falls back to the env rate and says so", async () => {
  const ref = await liveReferenceRate({ sources: [down("fx"), down("textile")], fallback: "1444.5" }).reference(1n);
  assert.equal(ref?.fallback, true);
  assert.equal(ref?.ngnPerUsdt, "1444.5");
  assert.equal(ref?.failed.length, 2);
});

test("all sources down with no fallback gives no reference", async () => {
  assert.equal(await liveReferenceRate({ sources: [down("fx")] }).reference(1n), undefined);
});

test("live answers are cached for 60 s; fallbacks are not", async () => {
  let calls = 0;
  let t = 0;
  const counting: LiveRateSource = { name: "fx", rate: async () => (calls++, "1400") };
  const live = liveReferenceRate({ sources: [counting], now: () => t });
  await live.reference(5n);
  t = 59_000;
  await live.reference(5n);
  assert.equal(calls, 1);
  t = 61_000;
  await live.reference(5n);
  assert.equal(calls, 2);
});

test("fxApiSource reads rates.NGN from open.er-api.com", async () => {
  const fetch = (async () => new Response(JSON.stringify({ result: "success", rates: { NGN: 1369.025872 } }))) as typeof globalThis.fetch;
  assert.equal(await fxApiSource({ fetch }).rate(1n, new AbortController().signal), "1369.025872");
  const bad = (async () => new Response(JSON.stringify({ result: "error" }))) as typeof globalThis.fetch;
  await assert.rejects(fxApiSource({ fetch: bad }).rate(1n, new AbortController().signal), /no NGN rate/);
});

// ---- guard ------------------------------------------------------------------------------------

const ref = { ngnPerUsdt: "1412", sources: [{ name: "fx", rate: "1412" }], failed: [], fallback: false, at: 0 };

test("a better-than-market quote always passes", () => {
  const r = checkMarketRate("1456", ref, 150);
  assert.equal(r.ok, true);
  assert.ok(r.deviationBps > 0);
});

test("a quote worse than market by more than the limit fails with a plain reason", () => {
  const r = checkMarketRate("1380", ref, 150);
  assert.equal(r.ok, false);
  assert.match(r.detail, /^rate 1380 is 2\.27% worse than market \(ref 1412 from fx 1412\)/);
  assert.equal(r.deviationBps, -227);
});

// ---- agent paths ------------------------------------------------------------------------------

async function paid() {
  const { db, productId } = await seededDb();
  const inv = await createInvoice(db, productId, "Size M please");
  await transition(db, inv.id, "open", "paid", { payTxHash: "0xpay" });
  return { db, id: inv.id };
}

/** fakeExec whose quotes return `rates` in turn. */
function execWithRates(rates: string[]) {
  const base = fakeExec({});
  let i = 0;
  const exec = { ...base.exec, quote: async (n: bigint) => ({ ...(await base.exec.quote(n)), rate: rates[Math.min(i++, rates.length - 1)] }) };
  return { exec, calls: base.calls };
}

const live = (rate: string) => liveReferenceRate({ sources: [fixed("fx", rate), fixed("textile-preview", rate)] });

test("within band: settles first time and the receipt records the reference", async () => {
  const { db, id } = await paid();
  const { exec, calls } = execWithRates(["1439.95"]);
  const [r] = await runAgent(agentDeps(db, { exec, referenceRate: live("1444.5"), requoteDelayMs: 0 }));
  assert.equal(r.status, "settled");
  assert.deepEqual(calls, ["quote", "convert", "pay", "receipt"]);
  const rc = ((await getInvoice(db, id))!.receipt as Receipt).rateCheck!;
  assert.equal(rc.referenceRate, "1444.5");
  assert.deepEqual(rc.sources.map((s) => s.name), ["fx", "textile-preview"]);
  assert.equal(rc.deviationBps, -32);
  assert.equal(rc.requoted, false);
  assert.equal(rc.fallback, false);
});

test("outside band once: re-quotes, then settles", async () => {
  const { db, id } = await paid();
  const { exec, calls } = execWithRates(["1300", "1440"]);
  const [r] = await runAgent(agentDeps(db, { exec, referenceRate: live("1444.5"), requoteDelayMs: 0 }));
  assert.equal(r.status, "settled");
  assert.deepEqual(calls, ["quote", "cancel", "quote", "convert", "pay", "receipt"]);
  assert.equal(((await getInvoice(db, id))!.receipt as Receipt).rateCheck!.requoted, true);
  assert.ok((await eventsFor(db, id)).some((e) => e.kind === "rate.requote"));
});

test("outside band twice: holds with the market reason and pays no one", async () => {
  const { db, id } = await paid();
  const { exec, calls } = execWithRates(["1300", "1301"]);
  const deps = agentDeps(db, { exec, referenceRate: live("1444.5"), requoteDelayMs: 0 });
  const [r] = await runAgent(deps);
  assert.equal(r.status, "held");
  assert.match(r.reasons[0], /^fx-rate: rate 1301 is 9\.94% worse than market \(ref 1444\.5 from fx 1444\.5, textile-preview 1444\.5\)/);
  assert.deepEqual(calls, ["quote", "cancel", "quote", "cancel"]);
  assert.deepEqual(deps.held, [id]);
});

test("all sources down: uses the env fallback, logs it, and marks the receipt", async () => {
  const { db, id } = await paid();
  const { exec } = execWithRates(["1439.95"]);
  const referenceRate = liveReferenceRate({ sources: [down("fx"), down("textile-preview")], fallback: "1444.5" });
  const [r] = await runAgent(agentDeps(db, { exec, referenceRate, requoteDelayMs: 0 }));
  assert.equal(r.status, "settled");
  const fb = (await eventsFor(db, id)).find((e) => e.kind === "rate.reference_fallback")!;
  assert.match(fb.reason, /reference: fallback 1444\.5/);
  assert.equal(((await getInvoice(db, id))!.receipt as Receipt).rateCheck!.fallback, true);
});

test("no live source and no fallback: holds instead of guessing", async () => {
  const { db } = await paid();
  const { exec, calls } = execWithRates(["1439.95"]);
  const [r] = await runAgent(agentDeps(db, { exec, referenceRate: liveReferenceRate({ sources: [down("fx")] }), requoteDelayMs: 0 }));
  assert.equal(r.status, "held");
  assert.match(r.reasons[0], /no reference rate/);
  assert.deepEqual(calls, ["quote", "cancel"]);
});
