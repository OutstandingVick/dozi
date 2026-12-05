import { IconPlayerPause, IconWallet } from "@tabler/icons-react";
import Link from "next/link";
import { C, Callout, DocPage, H2, P, Table, docMeta } from "@/components/docs";

export const metadata = docMeta("owner-dashboard");

export default function Page() {
  return (
    <DocPage slug="owner-dashboard" lede="Run Dozi from your phone at /owner, signed with MetaMask.">
      <P>
        Open <Link href="/owner">/owner</Link> and connect the owner wallet in MetaMask. Every change you make there is signed by that wallet and checked
        on the server.
      </P>
      <H2>Sections</H2>
      <Table
        head={["Section", "What you do there"]}
        rows={[
          ["Held", "Read why an order was held, then Approve or Reject"],
          ["Orders", "Dollars in, naira out, rate, receipt and claim links with WhatsApp share"],
          ["Products", "Edit prices and cost sheets"],
          ["Invites", "Invite suppliers and add them as payees in one click"],
          ["Mandate", "Grant or revoke the Altana session"],
          ["Allowlist", "The raw on-chain payee list"],
        ]}
      />
      <Callout icon={IconWallet} tone="yellow">
        Connected the wrong account? Use <b>Switch wallet</b> in the notice to pick the owner account again.
      </Callout>
      <Callout icon={IconPlayerPause} tone="red">
        To stop everything in one action, <C>pause</C> the contract from the owner wallet. Claims and new payouts wait until you unpause.
      </Callout>
    </DocPage>
  );
}
