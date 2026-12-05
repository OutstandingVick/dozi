import { IconFlask } from "@tabler/icons-react";
import { C, Callout, Code, DocPage, H2, H3, P, Table, docMeta } from "@/components/docs";

export const metadata = docMeta("contracts");

export default function Page() {
  return (
    <DocPage slug="contracts" lede="DoziClaims holds every supplier’s share until they claim it. v2 adds gasless claims.">
      <H2>Functions</H2>
      <Table
        head={["Function", "Who", "Does"]}
        rows={[
          [<C key="1">createClaims(orderId, payees, amounts)</C>, "Agent", "Pulls cNGN, creates one claim per payee, marks the order paid"],
          [<C key="2">claim(claimId)</C>, "Payee", "Sends the claim’s cNGN to the payee"],
          [<C key="3">claimWithSig(claimId, deadline, sig)</C>, "Anyone (v2)", "Same, with the payee’s EIP-712 signature"],
          [<C key="4">addPayee / removePayee</C>, "Owner", "Edits the allowlist"],
          [<C key="5">setAgent(agent)</C>, "Owner", "Changes which address may create claims"],
          [<C key="6">reclaim(claimId)</C>, "Owner", "Takes back a claim unclaimed after 30 days"],
          [<C key="7">pause / unpause</C>, "Owner", "Stops and resumes claims and payouts"],
        ]}
      />
      <H2>Errors</H2>
      <Table
        head={["Error", "When"]}
        rows={[
          [<C key="a">NotPayee</C>, "A payee isn’t on the allowlist"],
          [<C key="b">OrderAlreadyPaid</C>, "createClaims runs twice for one order"],
          [<C key="c">NotClaimPayee</C>, "Someone other than the payee calls claim"],
          [<C key="d">AlreadySettled</C>, "A claim is claimed or reclaimed twice"],
          [<C key="e">ReclaimTooEarly</C>, "Reclaim before 30 days"],
          [<C key="f">SignatureExpired / BadSignature</C>, "A v2 claim signature is late or wrong"],
          [<C key="g">NotOwner / NotAgent</C>, "The caller lacks the role"],
        ]}
      />
      <H2>Events</H2>
      <P>
        <C>ClaimCreated</C>, <C>Claimed</C>, <C>Reclaimed</C>, <C>PayeeAdded</C>, <C>PayeeRemoved</C>, <C>AgentSet</C>.
      </P>
      <H3>EIP-712 claim type (v2)</H3>
      <Code lang="solidity">{`Claim(uint256 claimId, address payee, uint256 deadline)`}</Code>
      <Callout icon={IconFlask}>
        Run the Foundry tests with <C>npm run test:contracts</C>.
      </Callout>
    </DocPage>
  );
}
