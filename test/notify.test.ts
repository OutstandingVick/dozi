import { test } from "node:test";
import assert from "node:assert/strict";
import { createNotifier, heldText, waShareLink } from "../lib/dozi/notify";
import { createInvoice } from "../lib/dozi/store/invoices";
import { seededDb } from "./helpers";

const notice = async () => {
  const { db, productId } = await seededDb();
  return { invoice: await createInvoice(db, productId, "x"), explanation: "Held: the note asks for money.", reasons: ["r"], ownerUrl: "http://localhost:3000/owner" };
};

test("without WhatsApp config, held orders are logged", async () => {
  const lines: string[] = [];
  const n = createNotifier({}, { log: (l) => lines.push(l) });
  assert.equal(n.channel, "log");
  const h = await notice();
  await n.held(h);
  assert.match(lines[0], new RegExp(h.invoice.id));
  assert.match(lines[0], /Held: the note asks for money/);
});

test("with WhatsApp config, a text message is sent to the Cloud API", async () => {
  const sent: { url: string; body: Record<string, unknown>; auth: string }[] = [];
  const fakeFetch = (async (url: string, init: RequestInit) => {
    sent.push({ url, body: JSON.parse(String(init.body)), auth: (init.headers as Record<string, string>).authorization });
    return new Response("{}", { status: 200 });
  }) as typeof fetch;
  const n = createNotifier({ WHATSAPP_TOKEN: "tok", WHATSAPP_PHONE_NUMBER_ID: "123", WHATSAPP_TO: "2348000000000" }, { fetch: fakeFetch, log: () => undefined });
  assert.equal(n.channel, "whatsapp+log");
  const h = await notice();
  await n.held(h);
  await new Promise((r) => setTimeout(r, 0));
  assert.equal(sent[0].url, "https://graph.facebook.com/v21.0/123/messages");
  assert.equal(sent[0].auth, "Bearer tok");
  assert.deepEqual(sent[0].body, { messaging_product: "whatsapp", to: "2348000000000", type: "text", text: { body: heldText(h), preview_url: false } });
});

test("a WhatsApp failure never blocks or throws", async () => {
  const lines: string[] = [];
  const n = createNotifier(
    { WHATSAPP_TOKEN: "tok", WHATSAPP_PHONE_NUMBER_ID: "123", WHATSAPP_TO: "234" },
    { fetch: (async () => new Response("bad token", { status: 401 })) as typeof fetch, log: (l) => lines.push(l) },
  );
  await assert.doesNotReject(n.held(await notice()));
  await new Promise((r) => setTimeout(r, 0));
  assert.ok(lines.some((l) => /WhatsApp failed: WhatsApp API 401/.test(l)));
});

test("payout: WhatsApp claim links go only to makers with a phone; everyone is logged", async () => {
  const { claimMessage } = await import("../lib/dozi/claimMessage");
  const sent: { to: string; body: string }[] = [];
  const lines: string[] = [];
  const fakeFetch = (async (_url: string, init: RequestInit) => {
    const b = JSON.parse(String(init.body));
    sent.push({ to: b.to, body: b.text.body });
    return new Response("{}", { status: 200 });
  }) as typeof fetch;
  const n = createNotifier({ WHATSAPP_TOKEN: "t", WHATSAPP_PHONE_NUMBER_ID: "1", WHATSAPP_TO: "234", NEXT_PUBLIC_SELLER_NAME: "Ada Couture" }, { fetch: fakeFetch, log: (l) => lines.push(l) });
  await n.payout({
    invoiceId: "inv_1",
    product: "Ankara two-piece",
    claims: [
      { claimId: "7", amount: "1200", label: "Mama Tola", phone: "2348012345678", url: "https://dozi.app/claim/7" },
      { claimId: "8", amount: "300", label: "Rider", phone: null, url: "https://dozi.app/claim/8" },
    ],
  });
  await new Promise((r) => setTimeout(r, 0));
  assert.deepEqual(sent, [{ to: "2348012345678", body: "Hi Mama Tola, your ₦1,200 for Ankara two-piece from Ada Couture is ready. Claim it here (Google sign-in, no fees): https://dozi.app/claim/7" }]);
  assert.equal(lines.filter((l) => l.includes("claim link")).length, 2);
  assert.match(claimMessage({ amount: "300", url: "u" }), /^Hi, your ₦300 from us is ready/);
});

test("with Resend config, a held order emails the owner with a /owner link and a WhatsApp forward link", async () => {
  const sent: { url: string; body: Record<string, unknown>; auth: string }[] = [];
  const fakeFetch = (async (url: string, init: RequestInit) => {
    sent.push({ url, body: JSON.parse(String(init.body)), auth: (init.headers as Record<string, string>).authorization });
    return new Response("{}", { status: 200 });
  }) as typeof fetch;
  const n = createNotifier({ RESEND_API_KEY: "re_test", OWNER_EMAIL: "owner@example.com" }, { fetch: fakeFetch, log: () => undefined });
  assert.equal(n.channel, "email+log");
  const h = await notice();
  await n.held(h);
  await new Promise((r) => setTimeout(r, 0));
  assert.equal(sent[0].url, "https://api.resend.com/emails");
  assert.equal(sent[0].auth, "Bearer re_test");
  assert.deepEqual(sent[0].body.to, ["owner@example.com"]);
  assert.equal(sent[0].body.from, "Dozi <onboarding@resend.dev>");
  assert.match(String(sent[0].body.subject), new RegExp(h.invoice.id));
  assert.match(String(sent[0].body.text), /Review: http:\/\/localhost:3000\/owner/);
  assert.match(String(sent[0].body.text), /https:\/\/wa\.me\/\?text=/);
});

test("without email config, the held order is logged and the missing config is said", async () => {
  const lines: string[] = [];
  await createNotifier({}, { log: (l) => lines.push(l) }).held(await notice());
  assert.ok(lines.some((l) => /email not configured/.test(l)));
});

test("an email failure never blocks or throws", async () => {
  const lines: string[] = [];
  const failing = (async () => new Response("bad key", { status: 401 })) as unknown as typeof fetch;
  const n = createNotifier({ RESEND_API_KEY: "re_bad", OWNER_EMAIL: "o@example.com" }, { fetch: failing, log: (l) => lines.push(l) });
  await n.held(await notice());
  await new Promise((r) => setTimeout(r, 0));
  assert.ok(lines.some((l) => /email failed: Resend API 401/.test(l)));
});

test("waShareLink encodes the text for wa.me", () => {
  assert.equal(waShareLink("a b&c"), "https://wa.me/?text=a%20b%26c");
});
