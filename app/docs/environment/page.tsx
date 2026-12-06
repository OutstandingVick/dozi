import { IconLockAccess } from "@tabler/icons-react";
import { C, Callout, DocPage, H2, Table, docMeta } from "@/components/docs";

export const metadata = docMeta("environment");

const k = (s: string) => <C key={s}>{s}</C>;

export default function Page() {
  return (
    <DocPage slug="environment" lede="Settings Dozi reads from .env locally and from Vercel in production.">
      <H2>Server</H2>
      <Table
        head={["Variable", "Purpose"]}
        rows={[
          [k("ATTRIBUTION_TAG"), "Tag added to every Dozi transaction; Dozi won’t start without it"],
          [k("AGENT_PRIVATE_KEY"), "Agent wallet key (local watcher only, never on Vercel)"],
          [k("AGENT_ADDRESS"), "Agent wallet address, for the pay page"],
          [k("AGENT_MODE"), "eoa (default) or altana"],
          [k("DOZI_CLAIMS_ADDRESS / _VERSION"), "Which claims contract to use"],
          [k("RELAYER_PRIVATE_KEY"), "Separate key that pays gas for gasless claims"],
          [k("TURSO_DATABASE_URL / TURSO_AUTH_TOKEN"), "Hosted store shared by the app and the watcher"],
          [k("RPC_URL"), "Celo RPC endpoint"],
          [k("MAX_RATE_DEVIATION_BPS"), "How far a quote may drift from the reference rate"],
          [k("LLM_API_KEY"), "Optional: adds the LLM note check"],
          [k("RESEND_API_KEY / OWNER_EMAIL"), "Emails the owner when an order is held; without them the hold is only logged"],
          [k("WHATSAPP_TOKEN"), "Optional (needs a Meta business setup): also sends held alerts and claim links on WhatsApp"],
          [k("DOZI_MCP_API_KEY"), "Bearer key for the /api/mcp endpoint (16+ chars); without it the endpoint refuses every request"],
        ]}
      />
      <H2>Browser</H2>
      <Table
        head={["Variable", "Purpose"]}
        rows={[
          [k("NEXT_PUBLIC_WEB3AUTH_CLIENT_ID"), "Google sign-in (MetaMask Embedded Wallets)"],
          [k("NEXT_PUBLIC_WEB3AUTH_NETWORK"), "devnet = Sapphire Devnet"],
          [k("NEXT_PUBLIC_DOZI_CLAIMS_ADDRESS / _VERSION"), "Claims contract for the claim page"],
          [k("NEXT_PUBLIC_ATTRIBUTION_TAG"), "Tag for owner-signed transactions"],
          [k("NEXT_PUBLIC_SELLER_NAME"), "Brand name shown to customers"],
          [k("NEXT_PUBLIC_DEMO_RECEIPT"), "Order ID for the landing page’s live receipt"],
        ]}
      />
      <Callout icon={IconLockAccess} tone="red">
        <C>npx tsx scripts/vercel-env.ts --apply</C> copies deploy variables to Vercel and never copies the agent keys. <C>/api/health</C> lists
        what’s set without showing values.
      </Callout>
    </DocPage>
  );
}
