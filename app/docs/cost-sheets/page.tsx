import { IconBulb } from "@tabler/icons-react";
import { C, Callout, Code, DocPage, H2, P, Table, docMeta } from "@/components/docs";

export const metadata = docMeta("cost-sheets");

export default function Page() {
  return (
    <DocPage slug="cost-sheets" lede="A cost sheet says who gets how much naira for each product sold.">
      <P>Every product has a price in USD₮ and a cost sheet: a list of payees, each with a label, an address and a naira amount.</P>
      <Code lang="json">{`
{
  "id": "ankara-two-piece",
  "name": "Ankara two-piece",
  "priceUsdt": "1.10",
  "costSheet": [
    { "payeeLabel": "tailor", "payeeAddress": "0x…", "ngnAmount": "1200" },
    { "payeeLabel": "rider",  "payeeAddress": "0x…", "ngnAmount": "300" }
  ]
}
`}</Code>
      <H2>Rules</H2>
      <Table
        head={["Rule", "Why"]}
        rows={[
          ["Payees come only from the cost sheet", "A customer’s note can never add or change a recipient"],
          ["Every payee must be allowlisted on-chain", "The contract reverts NotPayee otherwise"],
          ["The USD₮ needed must not exceed the USD₮ paid", "Dozi never tops up an order from its own funds"],
        ]}
      />
      <Callout icon={IconBulb}>
        Edit products and cost sheets on the <C>/owner</C> dashboard. Changing a cost sheet affects new invoices only.
      </Callout>
    </DocPage>
  );
}
