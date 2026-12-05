import { IconAlertTriangle } from "@tabler/icons-react";
import { C, Callout, Code, DocPage, H2, P, Table, Toggle, docMeta } from "@/components/docs";

export const metadata = docMeta("invoices");

export default function Page() {
  return (
    <DocPage slug="invoices" lede="An invoice is a payment request for one product, with an amount nobody else will send.">
      <H2>Exact amounts</H2>
      <P>
        Each invoice amount is the product price plus 1–99 atomic units of USD₮ (“dust”). A $1.10 product might be invoiced as <C>1.100037</C>{" "}
        USD₮. The watcher matches payments by that exact amount, so two customers paying for the same product never get mixed up.
      </P>
      <Callout icon={IconAlertTriangle} tone="yellow">
        A payment that doesn’t match any open invoice exactly is logged as unmatched and isn’t settled. The customer must send the amount shown on the
        pay page.
      </Callout>
      <H2>Creating one</H2>
      <Code>{`
POST /api/invoices
{ "productId": "ankara-two-piece", "note": "Size M please, gift wrap" }
`}</Code>
      <P>
        The response includes the pay link <C>/pay/&lt;invoiceId&gt;</C>, which shows the amount, the agent address and an EIP-681 QR code the
        customer can scan with their wallet.
      </P>
      <H2>Lifecycle</H2>
      <Table
        head={["State", "Meaning"]}
        rows={[
          [<C key="1">open</C>, "Waiting for the exact payment"],
          [<C key="2">paid</C>, "Payment matched; checks running"],
          [<C key="3">held</C>, "Something needs the owner’s decision"],
          [<C key="4">settled</C>, "Converted, claims created, receipt written"],
          [<C key="5">rejected</C>, "The owner declined a held order"],
          [<C key="6">failed</C>, "A step failed; it can be resumed"],
        ]}
      />
      <Toggle title="Why not let customers pay any amount?">
        <p>
          Dozi reads plain token transfers, which carry no reference field. A unique amount is the only reliable way to tell which invoice a
          payment belongs to.
        </p>
      </Toggle>
      <Toggle title="Does Dozi tag the customer’s payment?">
        <p>No. The customer’s transaction is theirs. Only transactions Dozi itself sends carry the attribution tag.</p>
      </Toggle>
    </DocPage>
  );
}
