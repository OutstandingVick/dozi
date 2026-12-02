import type { Invoice } from "./store/invoices";

export type HeldNotice = { invoice: Invoice; explanation: string; reasons: string[]; ownerUrl?: string };

export interface Notifier {
  readonly channel: string;
  held(n: HeldNotice): Promise<void>;
}

type Fetch = typeof fetch;

export function heldText(n: HeldNotice): string {
  return [`Dozi held order ${n.invoice.id}.`, n.explanation, n.ownerUrl ? `Review: ${n.ownerUrl}` : "Review it in /owner."].join("\n");
}

/** Always available: writes to the console. The /owner held queue is the source of truth either way. */
export function logNotifier(log: (line: string) => void = console.log): Notifier {
  return { channel: "log", held: async (n) => log(`[notify] ${heldText(n).replace(/\n/g, " · ")}`) };
}

/**
 * WhatsApp Cloud API text message. Note: Meta only delivers free-form text inside a 24-hour
 * customer-service window; outside it a pre-approved template is required.
 */
export function whatsappNotifier(opts: { token: string; phoneNumberId: string; to: string; apiVersion?: string; fetch?: Fetch; timeoutMs?: number }): Notifier {
  const doFetch = opts.fetch ?? fetch;
  const url = `https://graph.facebook.com/${opts.apiVersion ?? "v21.0"}/${opts.phoneNumberId}/messages`;
  return {
    channel: "whatsapp",
    async held(n) {
      const res = await doFetch(url, {
        method: "POST",
        headers: { authorization: `Bearer ${opts.token}`, "content-type": "application/json" },
        body: JSON.stringify({ messaging_product: "whatsapp", to: opts.to, type: "text", text: { body: heldText(n), preview_url: false } }),
        signal: AbortSignal.timeout(opts.timeoutMs ?? 5_000),
      });
      if (!res.ok) throw new Error(`WhatsApp API ${res.status}: ${(await res.text().catch(() => "")).slice(0, 200)}`);
    },
  };
}

/**
 * The owner notifier: WhatsApp when WHATSAPP_TOKEN (+ WHATSAPP_PHONE_NUMBER_ID, WHATSAPP_TO) is set,
 * always also the log. Never throws and never blocks the agent: WhatsApp failures are logged.
 */
export function createNotifier(env: Record<string, string | undefined> = process.env, deps: { fetch?: Fetch; log?: (line: string) => void } = {}): Notifier {
  const log = logNotifier(deps.log);
  const wa =
    env.WHATSAPP_TOKEN && env.WHATSAPP_PHONE_NUMBER_ID && env.WHATSAPP_TO
      ? whatsappNotifier({ token: env.WHATSAPP_TOKEN, phoneNumberId: env.WHATSAPP_PHONE_NUMBER_ID, to: env.WHATSAPP_TO, apiVersion: env.WHATSAPP_API_VERSION, fetch: deps.fetch })
      : undefined;
  return {
    channel: wa ? "whatsapp+log" : "log",
    async held(n) {
      await log.held(n);
      if (!wa) return;
      // Fire and forget: the held queue in /owner already has the order.
      void wa.held(n).catch((e) => (deps.log ?? console.error)(`[notify] WhatsApp failed: ${e instanceof Error ? e.message : e}`));
    },
  };
}
