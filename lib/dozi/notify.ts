import { claimMessage } from "./claimMessage";
import type { Invoice } from "./store/invoices";

export type HeldNotice = { invoice: Invoice; explanation: string; reasons: string[]; ownerUrl?: string };

export type PayoutNotice = { invoiceId: string; product: string | null; claims: { claimId: string; amount: string; label: string | null; phone: string | null; url: string }[] };

export interface Notifier {
  readonly channel: string;
  held(n: HeldNotice): Promise<void>;
  /** Claim links for a settled order: WhatsApp to makers with a phone on file, logged otherwise. */
  payout(n: PayoutNotice): Promise<void>;
}

type Fetch = typeof fetch;

export function heldText(n: HeldNotice): string {
  return [`Dozi held order ${n.invoice.id}.`, n.explanation, n.ownerUrl ? `Review: ${n.ownerUrl}` : "Review it in /owner."].join("\n");
}

/** One-tap forward on WhatsApp: opens WhatsApp with the held-order text, recipient chosen by the owner. */
export function waShareLink(text: string): string {
  return `https://wa.me/?text=${encodeURIComponent(text)}`;
}

/**
 * Email via Resend (https://resend.com/docs/api-reference/emails/send-email). Chosen over
 * Telegram because the owner needs no bot or chat id: one API key and an address. Without a
 * verified domain, Resend's default sender (onboarding@resend.dev) delivers to the Resend
 * account's own email, which is exactly the owner.
 */
export function emailNotifier(opts: { apiKey: string; to: string; from?: string; fetch?: Fetch; timeoutMs?: number }): Pick<Notifier, "channel" | "held"> {
  const doFetch = opts.fetch ?? fetch;
  return {
    channel: "email",
    async held(n) {
      const text = heldText(n);
      const share = waShareLink(text);
      const res = await doFetch("https://api.resend.com/emails", {
        method: "POST",
        headers: { authorization: `Bearer ${opts.apiKey}`, "content-type": "application/json" },
        body: JSON.stringify({
          from: opts.from ?? "Dozi <onboarding@resend.dev>",
          to: [opts.to],
          subject: `Dozi held order ${n.invoice.id}: your approval is needed`,
          text: `${text}

Nothing is paid until you approve or reject it.

Forward on WhatsApp: ${share}`,
        }),
        signal: AbortSignal.timeout(opts.timeoutMs ?? 5_000),
      });
      if (!res.ok) throw new Error(`Resend API ${res.status}: ${(await res.text().catch(() => "")).slice(0, 200)}`);
    },
  };
}

/** Always available: writes to the console. The /owner held queue is the source of truth either way. */
export function logNotifier(log: (line: string) => void = console.log): Notifier {
  return {
    channel: "log",
    held: async (n) => log(`[notify] ${heldText(n).replace(/\n/g, " · ")}`),
    payout: async (n) => {
      for (const c of n.claims) log(`[notify] claim link for ${c.label ?? "supplier"} (₦${c.amount}): ${c.url}`);
    },
  };
}

/**
 * WhatsApp Cloud API text message. Note: Meta only delivers free-form text inside a 24-hour
 * customer-service window; outside it a pre-approved template is required.
 */
export function whatsappNotifier(opts: { token: string; phoneNumberId: string; to: string; apiVersion?: string; fetch?: Fetch; timeoutMs?: number; seller?: string }): Notifier {
  const doFetch = opts.fetch ?? fetch;
  const url = `https://graph.facebook.com/${opts.apiVersion ?? "v21.0"}/${opts.phoneNumberId}/messages`;
  async function text(to: string, body: string, preview = false) {
    const res = await doFetch(url, {
      method: "POST",
      headers: { authorization: `Bearer ${opts.token}`, "content-type": "application/json" },
      body: JSON.stringify({ messaging_product: "whatsapp", to, type: "text", text: { body, preview_url: preview } }),
      signal: AbortSignal.timeout(opts.timeoutMs ?? 5_000),
    });
    if (!res.ok) throw new Error(`WhatsApp API ${res.status}: ${(await res.text().catch(() => "")).slice(0, 200)}`);
  }
  return {
    channel: "whatsapp",
    held: (n) => text(opts.to, heldText(n)),
    async payout(n) {
      for (const c of n.claims) {
        if (c.phone) await text(c.phone, claimMessage({ label: c.label, amount: c.amount, product: n.product, seller: opts.seller, url: c.url }), true);
      }
    },
  };
}

/**
 * The owner notifier. Held orders: email (RESEND_API_KEY + OWNER_EMAIL) and/or WhatsApp
 * (WHATSAPP_TOKEN + WHATSAPP_PHONE_NUMBER_ID + WHATSAPP_TO), always also the log. Payout claim
 * links go to WhatsApp when configured. Never throws and never blocks the agent: the /owner held
 * queue is the source of truth, and send failures are logged.
 */
export function createNotifier(env: Record<string, string | undefined> = process.env, deps: { fetch?: Fetch; log?: (line: string) => void } = {}): Notifier {
  const log = logNotifier(deps.log);
  const err = deps.log ?? console.error;
  const email =
    env.RESEND_API_KEY && env.OWNER_EMAIL ? emailNotifier({ apiKey: env.RESEND_API_KEY, to: env.OWNER_EMAIL, from: env.NOTIFY_FROM, fetch: deps.fetch }) : undefined;
  const wa =
    env.WHATSAPP_TOKEN && env.WHATSAPP_PHONE_NUMBER_ID && env.WHATSAPP_TO
      ? whatsappNotifier({ token: env.WHATSAPP_TOKEN, phoneNumberId: env.WHATSAPP_PHONE_NUMBER_ID, to: env.WHATSAPP_TO, apiVersion: env.WHATSAPP_API_VERSION, fetch: deps.fetch, seller: env.NEXT_PUBLIC_SELLER_NAME })
      : undefined;
  return {
    channel: [email && "email", wa && "whatsapp", "log"].filter(Boolean).join("+"),
    async held(n) {
      await log.held(n);
      if (!email) (deps.log ?? console.log)("[notify] email not configured (set RESEND_API_KEY and OWNER_EMAIL); the held order is in /owner");
      // Fire and forget: the held queue in /owner already has the order.
      if (email) void email.held(n).catch((e) => err(`[notify] email failed: ${e instanceof Error ? e.message : e}`));
      if (wa) void wa.held(n).catch((e) => err(`[notify] WhatsApp failed: ${e instanceof Error ? e.message : e}`));
    },
    async payout(n) {
      await log.payout(n);
      if (!wa) return;
      // Fire and forget: /owner always has the links and a WhatsApp share button.
      void wa.payout(n).catch((e) => err(`[notify] WhatsApp payout failed: ${e instanceof Error ? e.message : e}`));
    },
  };
}
