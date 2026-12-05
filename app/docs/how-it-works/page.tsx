import { IconRecycle } from "@tabler/icons-react";
import Link from "next/link";
import { C, Callout, Code, DocPage, H2, P, Steps, docMeta } from "@/components/docs";

export const metadata = docMeta("how-it-works");

export default function Page() {
  return (
    <DocPage slug="how-it-works" lede="From a customer’s dollar payment to naira in a supplier’s wallet.">
      <Code lang="flow">{`
customer ──pays exact USD₮──▶ agent wallet
                                  │  watcher polls Transfer logs
                                  ▼
                       invoice matched by unique amount
                                  │
              ┌── note check: regex always + LLM (can only ADD a hold)
              ├── guards: cost sheet · not already paid · payees allowlisted
              ▼
   flagged? ──yes──▶ HELD ─▶ owner approves (signed) or rejects
      │no
      ▼
  quote ─▶ funds-cover + FX guards ─▶ convert ─▶ createClaims ─▶ receipt ─▶ SETTLED
`}</Code>
      <H2>The steps</H2>
      <Steps
        items={[
          <>
            <b>Invoice.</b> The owner creates an invoice for a product. Its amount is the price plus a tiny unique “dust” so the payment can be matched. See{" "}
            <Link href="/docs/invoices">Invoices</Link>.
          </>,
          <>
            <b>Payment.</b> The customer sends that exact USD₮ amount to the agent wallet. The watcher finds it.
          </>,
          <>
            <b>Checks.</b> The note is scanned, and every <Link href="/docs/guards">guard</Link> runs. Anything odd is held for the owner.
          </>,
          <>
            <b>Convert.</b> Dozi asks Textile FX for an exact-output quote and swaps just enough USD₮ for the naira the cost sheet needs.
          </>,
          <>
            <b>Pay.</b> <C>createClaims</C> locks each supplier’s cNGN in <C>DoziClaims</C>, one claim per payee.
          </>,
          <>
            <b>Claim.</b> The supplier opens the claim link, signs with Google, and the relayer submits the claim. They pay no gas.
          </>,
          <>
            <b>Receipt.</b> A public <Link href="/docs/receipts">receipt</Link> lists every amount and transaction.
          </>,
        ]}
      />
      <Callout icon={IconRecycle} tone="blue">
        If something fails after the swap, Dozi resumes the order without swapping a second time.
      </Callout>
      <P>Every transaction Dozi sends carries the attribution tag and is checked with <C>verifyTx</C> before it appears on a receipt.</P>
    </DocPage>
  );
}
