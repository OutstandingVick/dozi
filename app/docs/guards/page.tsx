import { IconShieldCheck } from "@tabler/icons-react";
import { C, Callout, DocPage, H2, P, Table, docMeta } from "@/components/docs";

export const metadata = docMeta("guards");

export default function Page() {
  return (
    <DocPage slug="guards" lede="Rule-based checks that run before any money moves. If one fails, nothing is sent.">
      <Table
        head={["Guard", "Checks", "On failure"]}
        rows={[
          ["Cost sheet", "Amounts and payees match the product’s cost sheet", "Order held"],
          ["Duplicate order", "The order ID was never paid, in the store and on-chain", "Refused"],
          ["Allowlist", "Every payee is on the DoziClaims allowlist", "Order held"],
          ["Funds cover", "USD₮ the swap needs ≤ USD₮ the customer paid", "Refused"],
          ["FX rate", <>Firm quote is not worse than the live market reference by more than <C key="b">MAX_RATE_DEVIATION_BPS</C></>, "Re-quoted once, then held"],
          ["Note check", "Regex for payment instructions or injection, plus the optional LLM", "Order held"],
        ]}
      />
      <H2>The rate check</H2>
      <P>
        The reference is the median of two live sources: a public FX API (open.er-api.com) and a Textile preview quote for the same order size. It is
        cached for 60 seconds and each source has 3 seconds to answer. A quote better than market always passes. If no source answers, Dozi uses{" "}
        <C>REFERENCE_NGN_PER_USDT</C> and logs <C>reference: fallback</C>. Every receipt records the reference, its sources and the deviation.
      </P>
      <H2>The note check</H2>
      <P>
        Customers can leave a note. The regex check always runs; if <C>LLM_API_KEY</C> is set, an LLM also reads it. The LLM can only add a hold, never
        remove one, and invalid output or a refusal counts as suspicious.
      </P>
      <Callout icon={IconShieldCheck} tone="green">
        Approving a held order re-runs every guard. Even a wrong approval can’t pay an unlisted address, because the contract checks the allowlist
        too.
      </Callout>
    </DocPage>
  );
}
