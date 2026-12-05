import { IconFlask, IconLockAccess } from "@tabler/icons-react";
import { C, Callout, Code, DocPage, H2, P, Steps, docMeta } from "@/components/docs";

export const metadata = docMeta("quickstart");

export default function Page() {
  return (
    <DocPage slug="quickstart" lede="Run Dozi locally, seed a product, and settle a test order end to end.">
      <H2>Requirements</H2>
      <Steps
        items={[
          "Node 20+ and npm",
          <>Foundry, for the contract tests (<C>forge</C>)</>,
          "A Celo wallet with a little USD₮ if you want a real order",
        ]}
      />
      <H2>Install</H2>
      <Code>{`
npm install
cp .env.example .env      # fill in ATTRIBUTION_TAG, AGENT_PRIVATE_KEY, DOZI_CLAIMS_ADDRESS, ...
`}</Code>
      <Callout icon={IconLockAccess} tone="red">
        Secrets live only in <C>.env</C>, which is gitignored. Never commit a private key, and never put the owner key in <C>.env</C>: the owner signs
        with MetaMask.
      </Callout>
      <H2>Test</H2>
      <Code>{`
npm test                  # agent library (node:test)
npm run test:contracts    # DoziClaims (Foundry)
npm run test:e2e          # gasless claim on a Celo mainnet fork
`}</Code>
      <H2>Run the app and the watcher</H2>
      <Code>{`
npm run seed              # sample product with a cost sheet
npm run dev               # http://localhost:3000 — /owner, /pay/<invoiceId>
npm run watch             # detect payments, then hold or settle
`}</Code>
      <H2>Create an invoice</H2>
      <Code lang="bash">{`
curl -X POST localhost:3000/api/invoices \\
  -H 'content-type: application/json' \\
  -d '{"productId":"ankara-two-piece","note":"Size M please"}'
`}</Code>
      <P>
        The response has a <C>/pay/&lt;id&gt;</C> link with the exact amount to send. Pay that exact amount in USD₮ and the watcher settles the order.
      </P>
      <Callout icon={IconFlask}>
        Want to see the guards without spending anything? <C>npx tsx scripts/run-order.ts --dry-run</C> runs every guard and a live preview quote, and
        sends nothing.
      </Callout>
    </DocPage>
  );
}
