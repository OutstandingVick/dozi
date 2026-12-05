import { IconDeviceMobile } from "@tabler/icons-react";
import Link from "next/link";
import { C, Callout, DocPage, H2, P, Steps, Table, docMeta } from "@/components/docs";

export const metadata = docMeta("claims");

export default function Page() {
  return (
    <DocPage slug="claims" lede="A claim is a supplier’s share of an order, locked in DoziClaims until they collect it.">
      <P>
        <C>createClaims(orderId, payees, amounts)</C> moves the order’s cNGN into the contract and creates one claim per payee. Only that payee can
        collect it.
      </P>
      <H2>Gasless claiming (v2)</H2>
      <Steps
        items={[
          <>The supplier opens <C>/claim/&lt;id&gt;</C> and signs in with Google.</>,
          <>Their embedded wallet signs an EIP-712 <C>Claim(claimId, payee, deadline)</C>. No transaction, no gas.</>,
          <>The relayer checks the signature, simulates, and calls <C>claimWithSig</C> from its own tagged key.</>,
          "The cNGN goes to the payee, always, whoever submits.",
        ]}
      />
      <H2>Rules</H2>
      <Table
        head={["Rule", "Detail"]}
        rows={[
          ["One settlement", "A claim settles once; replays revert AlreadySettled"],
          ["Expiry", "Signatures carry a deadline; late ones revert SignatureExpired"],
          ["Pause", "If the owner pauses the contract, claims wait"],
          ["Reclaim", "The owner can reclaim an unclaimed share after 30 days"],
          ["Smart wallets", "ERC-1271 payees are supported"],
        ]}
      />
      <Callout icon={IconDeviceMobile}>
        Suppliers: see <Link href="/docs/claiming">Claiming naira</Link> for the step-by-step on a phone.
      </Callout>
    </DocPage>
  );
}
