/** What the deployed app needs, by feature. Values are never returned, only whether they're set. */
export const ENV_SPEC = [
  { key: "TURSO_DATABASE_URL", secret: false, where: "server", feature: "hosted store (orders, invites, receipts)", required: true },
  { key: "TURSO_AUTH_TOKEN", secret: true, where: "server", feature: "hosted store", required: true },
  { key: "ATTRIBUTION_TAG", secret: false, where: "server", feature: "tagging relayed claims and verifying receipts", required: true },
  { key: "NEXT_PUBLIC_ATTRIBUTION_TAG", secret: false, where: "browser", feature: "tagging owner and maker transactions", required: true },
  { key: "DOZI_CLAIMS_ADDRESS", secret: false, where: "server", feature: "active claims contract", required: true },
  { key: "DOZI_CLAIMS_VERSION", secret: false, where: "server", feature: "1 or 2 (2 = gasless claims)", required: true },
  { key: "NEXT_PUBLIC_DOZI_CLAIMS_ADDRESS", secret: false, where: "browser", feature: "active claims contract", required: true },
  { key: "NEXT_PUBLIC_DOZI_CLAIMS_VERSION", secret: false, where: "browser", feature: "1 or 2", required: true },
  { key: "RELAYER_PRIVATE_KEY", secret: true, where: "server", feature: "gasless claims (relayer pays gas)", required: true },
  { key: "NEXT_PUBLIC_WEB3AUTH_CLIENT_ID", secret: false, where: "browser", feature: "maker Google sign-in", required: true },
  { key: "NEXT_PUBLIC_WEB3AUTH_NETWORK", secret: false, where: "browser", feature: "Web3Auth network (devnet = Sapphire Devnet)", required: true },
  { key: "NEXT_PUBLIC_SELLER_NAME", secret: false, where: "browser", feature: "seller name on claim pages and receipts", required: false },
  { key: "NEXT_PUBLIC_DEMO_RECEIPT", secret: false, where: "browser", feature: "landing page live receipt (order id)", required: false },
  { key: "AGENT_ADDRESS", secret: false, where: "server", feature: "address shown on /pay (agent key stays on your machine)", required: true },
  { key: "RPC_URL", secret: false, where: "server", feature: "custom Celo RPC (default forno)", required: false },
  { key: "WHATSAPP_TOKEN", secret: true, where: "server", feature: "WhatsApp Cloud API (optional)", required: false },
] as const;

/** The agent and Altana keys never go to Vercel: the watcher/agent runs on the owner's machine. */
export const NEVER_DEPLOY = ["AGENT_PRIVATE_KEY", "ALTANA_SESSION_KEY", "PAYEE_TAILOR_PRIVATE_KEY", "PAYEE_RIDER_PRIVATE_KEY", "LLM_API_KEY"] as const;

export function deployStatus(env: Record<string, string | undefined> = process.env) {
  const vars = ENV_SPEC.map((v) => ({ key: v.key, set: !!env[v.key]?.trim(), required: v.required, feature: v.feature }));
  const leaked = NEVER_DEPLOY.filter((k) => !!env[k]?.trim() && !!env.VERCEL);
  return {
    ready: vars.every((v) => v.set || !v.required) && leaked.length === 0,
    missing: vars.filter((v) => v.required && !v.set).map((v) => v.key),
    vars,
    // On Vercel, these must not be present: they belong on the agent's machine only.
    shouldNotBeHere: leaked,
  };
}
