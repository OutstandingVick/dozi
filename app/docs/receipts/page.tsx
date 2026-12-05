import { IconEyeOff } from "@tabler/icons-react";
import { C, Callout, DocPage, H2, P, Bullets, docMeta } from "@/components/docs";

export const metadata = docMeta("receipts");

export default function Page() {
  return (
    <DocPage slug="receipts" lede="Every settled order gets a public page anyone can check.">
      <P>
        A receipt lives at <C>/r/&lt;orderId&gt;</C>. Share it with a customer, a supplier or a judge.
      </P>
      <H2>What it shows</H2>
      <Bullets
        items={[
          "The product and the USD₮ received",
          "The exchange rate Dozi got",
          "Each supplier’s naira by label, with live claim status",
          <>Every transaction, each with its <C key="v">verifyTx</C> result for the attribution tag</>,
        ]}
      />
      <Callout icon={IconEyeOff} tone="gray">
        Receipts show no wallet addresses or personal data, only labels like “tailor” and “rider”.
      </Callout>
    </DocPage>
  );
}
