import { IconClock } from "@tabler/icons-react";
import { C, Callout, DocPage, H2, Table, docMeta } from "@/components/docs";

export const metadata = docMeta("api");

export default function Page() {
  return (
    <DocPage slug="api" lede="The Next.js routes behind the app. Owner-only routes need a signature from the owner wallet.">
      <H2>Public</H2>
      <Table
        head={["Method", "Path", "Purpose"]}
        rows={[
          ["POST", <C key="1">/api/invoices</C>, "Create an invoice for a product"],
          ["GET", <C key="2">/api/products</C>, "List products"],
          ["GET", <C key="3">/api/claims/[id]</C>, "A claim’s state"],
          ["POST", <C key="4">/api/claims/[id]/relay</C>, "Submit a signed gasless claim"],
          ["GET", <C key="5">/api/invites/[id]</C>, "An invite’s state"],
          ["POST", <C key="6">/api/invites/[id]/accept</C>, "A supplier joins with a signed message"],
          ["GET", <C key="7">/api/health</C>, "What’s configured (never values)"],
          ["POST", <C key="8">/api/mcp</C>, "MCP server for AI chat apps (Bearer DOZI_MCP_API_KEY; request and inspect only)"],
        ]}
      />
      <H2>Owner</H2>
      <Table
        head={["Method", "Path", "Purpose"]}
        rows={[
          ["POST", <C key="1">/api/products</C>, "Create or edit a product and cost sheet"],
          ["GET", <C key="2">/api/orders</C>, "Orders with receipts"],
          ["POST", <C key="3">/api/orders/[id]/decision</C>, "Approve or reject a held order"],
          ["GET / POST", <C key="4">/api/invites</C>, "List or create invites"],
          ["POST", <C key="5">/api/invites/[id]/added</C>, "Mark an invite as added on-chain"],
          ["GET", <C key="6">/api/altana</C>, "Mandate status"],
          ["POST", <C key="7">/api/altana/session · /revoked</C>, "Record a grant or revoke"],
          ["GET", <C key="8">/api/payee-migration</C>, "Payees to re-add on a new contract"],
        ]}
      />
      <Callout icon={IconClock} tone="yellow">
        The relay route allows one relay per claim and 3 attempts per 10 minutes.
      </Callout>
    </DocPage>
  );
}
