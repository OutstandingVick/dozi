import { DocPage, Toggle, docMeta } from "@/components/docs";

export const metadata = docMeta("faq");

export default function Page() {
  return (
    <DocPage slug="faq" lede="Short answers to common questions.">
      <Toggle title="Why Celo?">
        <p>Low fees, a naira stablecoin (cNGN), USD₮, and an on-chain FX venue (Textile) on the same network.</p>
      </Toggle>
      <Toggle title="Does Dozi hold my money?">
        <p>Only for the moment between the customer’s payment and the swap. Suppliers’ shares sit in the claims contract, not with Dozi.</p>
      </Toggle>
      <Toggle title="What does the AI actually do?">
        <p>It reads customer notes and explains held orders in plain English. It can flag an order for you, but it never sends a transaction.</p>
      </Toggle>
      <Toggle title="What if the exchange rate moves?">
        <p>Dozi buys the exact naira the cost sheet needs. If the quote drifts too far from the reference rate, or needs more USD₮ than was paid, it refuses.</p>
      </Toggle>
      <Toggle title="Can a supplier cash out to a bank?">
        <p>cNGN can be swapped or off-ramped with any service that supports it. Dozi’s job ends when the naira is in the supplier’s wallet.</p>
      </Toggle>
      <Toggle title="What happens if I lose access to the owner wallet?">
        <p>The owner role is the only one that can change payees or pause. Keep that wallet’s recovery phrase safe; Dozi can’t recover it.</p>
      </Toggle>
    </DocPage>
  );
}
