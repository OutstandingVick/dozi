import { IconKey } from "@tabler/icons-react";
import { C, Callout, DocPage, H2, Table, docMeta } from "@/components/docs";

export const metadata = docMeta("security");

export default function Page() {
  return (
    <DocPage slug="security" lede="Every guarantee Dozi makes, and the thing that enforces it.">
      <Table
        head={["Guarantee", "Enforced by"]}
        rows={[
          ["Payees come only from the cost sheet, never from the customer’s note", <C key="1">buildOrder</C>],
          ["A note with payment instructions or an injection attempt is held, unpaid", "Regex check (always) plus LLM flag (can add, never remove)"],
          ["Approval can never pay an unlisted address", <>Guards re-run after approval, and the contract reverts <C key="2">NotPayee</C></>],
          ["An order is paid at most once", <><C key="3">orderPaid</C> on-chain plus the invoice state machine</>],
          ["Only the payee can collect a claim", <><C key="4">claim</C> / <C key="5">claimWithSig</C> always pay the payee</>],
          ["Every Dozi transaction carries the tag", <>Tagged wallet clients and <C key="6">verifyTx</C> on every receipt</>],
          ["The owner can stop Dozi in one action", <><C key="7">pause</C>, <C key="8">setAgent</C>, or passkey Revoke</>],
        ]}
      />
      <H2>Keys</H2>
      <Callout icon={IconKey} tone="gray">
        The owner key never leaves MetaMask. The agent and relayer keys are separate, live only in <C>.env</C>, and are never logged or committed. The
        LLM has no tools and can’t move money.
      </Callout>
    </DocPage>
  );
}
