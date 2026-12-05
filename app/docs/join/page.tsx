import { IconBan, IconDeviceMobile } from "@tabler/icons-react";
import { Callout, DocPage, H2, Steps, docMeta } from "@/components/docs";

export const metadata = docMeta("join");

export default function Page() {
  return (
    <DocPage slug="join" lede="For suppliers: accept an invite with your Google account. No app, no seed phrase.">
      <H2>Steps</H2>
      <Steps
        items={[
          "Open the invite link the brand sent you on WhatsApp.",
          "Tap Accept with Google and pick your account.",
          "Dozi creates a wallet on Celo for you, tied to that Google account.",
          "Tap Join. This only signs a message; it costs nothing.",
          "Wait for the brand to add you as a payee. The page updates when they do.",
        ]}
      />
      <Callout icon={IconDeviceMobile} tone="blue">
        Use the same Google account every time. It’s how you get back to the same wallet.
      </Callout>
      <Callout icon={IconBan} tone="gray">
        Dozi never asks for a password, a seed phrase or money to join.
      </Callout>
    </DocPage>
  );
}
