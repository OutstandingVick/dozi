import { test } from "node:test";
import assert from "node:assert/strict";
import { createNotifier, heldText } from "../lib/dozi/notify";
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
