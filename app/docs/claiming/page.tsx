import { IconCash } from "@tabler/icons-react";
import Link from "next/link";
import { Callout, DocPage, H2, P, Steps, Toggle, docMeta } from "@/components/docs";

export const metadata = docMeta("claiming");

export default function Page() {
  return (
    <DocPage slug="claiming" lede="For suppliers: collect your naira in one tap. You pay no gas.">
      <H2>Steps</H2>
      <Steps
        items={[
          "Open the claim link from WhatsApp.",
          "Sign in with the same Google account you joined with.",
          "Check the amount, then tap Claim.",
          "Your naira (cNGN) lands in your wallet. The page shows the transaction.",
        ]}
      />
      <P>
        You can see your balance and wallet details at <Link href="/wallet">/wallet</Link>.
      </P>
      <Toggle title="Why don’t I pay any fee?">
        <p>You only sign a message. Dozi’s relayer sends the transaction and pays the network fee, and the money always goes to you.</p>
      </Toggle>
      <Toggle title="What if I don’t claim right away?">
        <p>Your share waits in the contract. After 30 days unclaimed, the brand owner can take it back, so claim when you get the link.</p>
      </Toggle>
      <Toggle title="Can someone else claim my share?">
        <p>No. Only your signature works for your claim, and the funds can only go to your address.</p>
      </Toggle>
      <Callout icon={IconCash} tone="green">
        cNGN is a naira stablecoin on Celo: 1 cNGN is meant to equal ₦1.
      </Callout>
    </DocPage>
  );
}
