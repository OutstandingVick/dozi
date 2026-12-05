import { IconSignature } from "@tabler/icons-react";
import Link from "next/link";
import { Callout, DocPage, H2, P, Table, docMeta } from "@/components/docs";

export const metadata = docMeta("app");

export default function Page() {
  return (
    <DocPage slug="app" lede="The everyday view at /app: take orders, watch payouts, check the rate.">
      <P>
        Open <Link href="/app">/app</Link>. It reads the same store and contract as the owner console, but it doesn&apos;t sign anything, so you
        can keep it open on a laptop or phone all day.
      </P>
      <H2>Pages</H2>
      <Table
        head={["Page", "What it shows"]}
        rows={[
          ["Overview", "Naira paid out, USD₮ taken in, the live rate, orders that need you, latest orders"],
          ["New order", "Pick a product, add the customer's note, get a pay link to copy or send on WhatsApp"],
          ["Orders", "Every order with filters and search; each opens its amounts, claims, transactions and timeline"],
          ["Products", "Prices and cost sheets (edit them on the owner console)"],
          ["Suppliers", "Everyone on your cost sheets and whether DoziClaims allowlists them"],
          ["Rates", "The live USD₮→NGN reference and a payout calculator"],
          ["Status", "Which settings are present, the store and the claims contract"],
        ]}
      />
      <Callout icon={IconSignature} tone="yellow">
        Approving held orders, editing products and adding payees need the owner wallet, so they stay on <Link href="/owner">/owner</Link>.
      </Callout>
    </DocPage>
  );
}
