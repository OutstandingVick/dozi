import { IconShieldCheck } from "@tabler/icons-react";
import { C, Callout, Code, DocPage, H2, P, Steps, Table, docMeta } from "@/components/docs";

export const metadata = docMeta("ai-chat");

export default function Page() {
  return (
    <DocPage slug="ai-chat" lede="Bill customers and check orders from Claude or ChatGPT through Dozi's MCP server.">
      <P>
        Type “Bill Sarah in London $45 for the Ankara two-piece” and get a pay link, or ask “Which orders are waiting for me?”, without opening
        another app.
      </P>
      <Callout icon={IconShieldCheck} tone="blue">
        The MCP can request and inspect payments. It can never move money. Approving a held order, adding a supplier or revoking the mandate still
        needs your wallet in the owner dashboard, so the chat gives you a link instead.
      </Callout>
      <H2>Tools</H2>
      <Table
        head={["Tool", "What it does"]}
        rows={[
          [<C key="1">create_invoice</C>, "Bill a customer for a product and return the exact USD₮ amount and pay link"],
          [<C key="2">list_products</C>, "Products, prices and each supplier’s naira share"],
          [<C key="3">get_order</C>, "One order by id or pay/receipt link: status, rate, supplier shares, receipt"],
          [<C key="4">list_orders</C>, "Recent orders, newest first, by status or start date"],
          [<C key="5">list_held_orders</C>, "Held orders with the reason and a review link"],
          [<C key="6">explain_order</C>, "Why an order settled or was held, step by step"],
          [<C key="7">get_safeguards</C>, "Dozi’s checks and the can’t-pay-a-stranger guarantee"],
        ]}
      />
      <P>
        There is also a <C>daily_summary</C> prompt for today’s sales, naira paid out and anything waiting.
      </P>
      <H2>Claude Desktop</H2>
      <Steps
        items={[
          <>Open Settings → Developer → Edit Config.</>,
          <>Add the server below, with the absolute path to your Dozi checkout.</>,
          <>Restart Claude Desktop. The tools menu lists seven Dozi tools.</>,
        ]}
      />
      <Code lang="json">{`{
  "mcpServers": {
    "dozi": {
      "command": "npx",
      "args": ["tsx", "/absolute/path/to/dozi/mcp/stdio.mts"]
    }
  }
}`}</Code>
      <H2>Remote clients</H2>
      <P>
        Set <C>DOZI_MCP_API_KEY</C> on the deployment (16 characters or more), then connect a Streamable HTTP client:
      </P>
      <Code lang="text">{`URL:    https://dozipay.vercel.app/api/mcp
Header: Authorization: Bearer <DOZI_MCP_API_KEY>`}</Code>
      <P>Without a key set, the endpoint refuses every request.</P>
    </DocPage>
  );
}
