import { test } from "node:test";
import assert from "node:assert/strict";
import { generatePrivateKey, privateKeyToAccount } from "viem/accounts";
import { assertNotExpired, effectiveRate, NoQuoteError, parseFirm, parsePreview, quote, QuoteExpiredError } from "../lib/dozi/verbs/quote";
import { createTextileClient, expiresAtMs, type RequestResponse } from "../lib/dozi/textile";

const D = { usdt: 6, cngn: 6 };

// Shape copied from a live Celo preview (1,500 cNGN exact output).
const preview = {
  status: "preview" as const,
  sellAmount: "1038409",
  buyAmount: "1500000000",
  feeAmount: "207",
  takerPays: "1038409",
  rateRay: "692134666666666666666666",
};

function firm(expiresAt: string | number): RequestResponse {
  return {
    status: "quoted",
    rfqId: "rfq_1",
    claimToken: "claim_1",
    quote: { ...preview, expiresAt, reactor: "0xa9AA0a64769cBed4d3B1Ceb4Df01CdE915C235b3", taker: "0x0000000000000000000000000000000000000001" },
    transactions: {
      approval: { to: "0x48065fbBE25f71C9282ddf5e1cD6D6A887483D5e", data: "0x095ea7b3", value: "0", chainId: 42220 },
      swap: { to: "0xa9AA0a64769cBed4d3B1Ceb4Df01CdE915C235b3", data: "0xdeadbeef", value: "0", chainId: 42220 },
    },
  };
}

test("parses a preview into atomic amounts and an effective rate", async () => {
  const q = parsePreview(preview, D);
  assert.equal(q.usdtIn, 1_038_409n);
  assert.equal(q.cngnOut, 1_500_000_000n);
  assert.equal(q.feeUsdt, 207n);
  assert.equal(q.rate, "1444.517526");
  assert.equal(q.expiresAt, null);
  assert.equal(q.firm, undefined);
});

test("effective rate respects differing decimals", async () => {
  // 1 USD₮ (6dp) -> 1,444.5 tokens at 18dp
  assert.equal(effectiveRate(1_000_000n, 1_444_500_000_000_000_000_000n, { usdt: 6, cngn: 18 }), "1444.5");
});

test("firm quote carries rfq id, claim token and transactions", async () => {
  const q = parseFirm(firm(1_900_000_000), D);
  assert.equal(q.firm?.rfqId, "rfq_1");
  assert.equal(q.firm?.swap.data, "0xdeadbeef");
  assert.equal(q.expiresAt, 1_900_000_000_000);
});

test("no_quote becomes NoQuoteError with the reason", async () => {
  assert.throws(() => parseFirm({ status: "no_quote", reason: "no_makers_online" }, D), (e: unknown) => e instanceof NoQuoteError && e.reason === "no_makers_online");
});

test("expiresAt accepts seconds, milliseconds and ISO strings", async () => {
  assert.equal(expiresAtMs(1_900_000_000), 1_900_000_000_000);
  assert.equal(expiresAtMs("1900000000000"), 1_900_000_000_000);
  assert.equal(expiresAtMs("2030-03-17T17:46:40.000Z"), 1_900_000_000_000);
  assert.throws(() => expiresAtMs("soon"));
});

test("expiry check applies a safety margin", async () => {
  const q = parseFirm(firm(1_000), D); // expires at t=1,000,000 ms
  assert.doesNotThrow(() => assertNotExpired(q, 994_000));
  assert.throws(() => assertNotExpired(q, 996_000), QuoteExpiredError);
  assert.doesNotThrow(() => assertNotExpired(parsePreview(preview, D), Number.MAX_SAFE_INTEGER));
});

test("quote() asks for exact cNGN output and signs a taker proof for firm quotes", async () => {
  const calls: { url: string; body: Record<string, unknown> }[] = [];
  const fakeFetch = (async (url: string, init: RequestInit) => {
    const body = JSON.parse(String(init.body));
    calls.push({ url, body });
    const data = url.endsWith("/rfq/preview") ? preview : firm(Math.floor(Date.now() / 1000) + 60);
    return new Response(JSON.stringify({ data }), { status: 200 });
  }) as typeof fetch;
  const textile = createTextileClient({ baseUrl: "https://textile.test/v2", fetch: fakeFetch });
  const account = privateKeyToAccount(generatePrivateKey());

  const p = await quote({ textile, chainId: 42220, cngnOut: 1_500_000_000n, decimals: D });
  assert.equal(p.firm, undefined);
  assert.equal(calls[0].body.buyAmount, "1500000000");
  assert.equal(calls[0].body.sellAmount, undefined);

  const f = await quote({ textile, chainId: 42220, cngnOut: 1_500_000_000n, decimals: D, account });
  assert.ok(f.firm);
  assert.equal(calls[1].body.taker, account.address);
  const proof = calls[1].body.takerProof as { nonce: string; issuedAt: number; signature: string };
  assert.match(proof.nonce, /^0x[0-9a-f]{64}$/);
  assert.match(proof.signature, /^0x[0-9a-f]+$/);
});

test("HTTP errors surface as TextileError", async () => {
  const textile = createTextileClient({
    baseUrl: "https://textile.test/v2",
    fetch: (async () => new Response(JSON.stringify({ error: { code: "bad_request" } }), { status: 400 })) as typeof fetch,
  });
  await assert.rejects(quote({ textile, chainId: 42220, cngnOut: 1n, decimals: D }), /Textile \/rfq\/preview failed \(400\)/);
});
