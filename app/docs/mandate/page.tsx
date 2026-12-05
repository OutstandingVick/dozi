import { IconCoin, IconHandOff } from "@tabler/icons-react";
import { C, Callout, DocPage, H2, P, Steps, Table, docMeta } from "@/components/docs";

export const metadata = docMeta("mandate");

export default function Page() {
  return (
    <DocPage slug="mandate" lede="Optional: let Dozi act from a passkey wallet under on-chain limits you can revoke in one tap.">
      <P>
        By default Dozi signs from its own agent wallet. With an Altana mandate, it instead uses a session key on your passkey wallet, limited by an
        on-chain policy.
      </P>
      <H2>What the policy allows</H2>
      <Table
        head={["Allowed", "Limit"]}
        rows={[
          [<>USD₮ / cNGN <C key="a">approve</C></>, "Daily cap"],
          ["The Textile FX reactor", "Daily cap"],
          [<C key="c">DoziClaims.createClaims</C>, "Recipients bounded by the allowlist"],
          ["Everything", "Until the expiry you set"],
        ]}
      />
      <H2>Set it up</H2>
      <Steps
        items={[
          <><C>npx tsx scripts/altana-grant.ts</C> creates Dozi’s session key in <C>.env</C> and prints the policy.</>,
          <>On <C>/owner</C>: <b>Create passkey wallet</b>, <b>Get exact fee quote</b>, <b>Confirm grant</b>.</>,
          <>Point <C>DoziClaims.setAgent</C> at the passkey wallet and set <C>AGENT_MODE=altana</C>.</>,
        ]}
      />
      <Callout icon={IconHandOff} tone="red">
        <b>Revoke (passkey)</b> on <C>/owner</C> ends the session in one transaction. Dozi refuses to sign from then on.
      </Callout>
      <Callout icon={IconCoin} tone="yellow">
        A first grant costs about 18.6 CELO in KeyStore fees. MetaMask can’t be the admin here because it won’t sign the EIP-7702 flow, so your
        passkey is.
      </Callout>
    </DocPage>
  );
}
