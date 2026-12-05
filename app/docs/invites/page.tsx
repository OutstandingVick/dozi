import { IconBan, IconCircleCheck } from "@tabler/icons-react";
import { C, Callout, DocPage, H2, Steps, docMeta } from "@/components/docs";

export const metadata = docMeta("invites");

export default function Page() {
  return (
    <DocPage slug="invites" lede="Bring a supplier on board without them needing a crypto wallet.">
      <H2>Steps</H2>
      <Steps
        items={[
          <>On <C>/owner</C>, create an invite with the supplier’s label and role (tailor, fabric vendor, dispatch rider).</>,
          "Send them the invite link on WhatsApp.",
          "They open it, sign in with Google, and sign a “Join” message that proves their wallet address.",
          <>Back on <C>/owner</C>, press <b>Add as payee</b>. This sends a tagged <C>addPayee</C> transaction from your wallet.</>,
          "Add their address to the product’s cost sheet so new orders pay them.",
        ]}
      />
      <Callout icon={IconCircleCheck} tone="green">
        The invite page shows the supplier a four-step ledger: invite sent, joined with Google, added as payee, first payout.
      </Callout>
      <Callout icon={IconBan} tone="gray">
        You can cancel a pending invite at any time. Removing a payee later is a separate on-chain <C>removePayee</C> call.
      </Callout>
    </DocPage>
  );
}
