import { IconHandStop } from "@tabler/icons-react";
import { C, Callout, DocPage, Table, docMeta } from "@/components/docs";

export const metadata = docMeta("scripts");

const s = (x: string) => <C key={x}>{x}</C>;

export default function Page() {
  return (
    <DocPage slug="scripts" lede="Command-line tools in scripts/, run with npx tsx.">
      <Table
        head={["Script", "Does"]}
        rows={[
          [s("watch.ts"), "Watches for payments, then holds or settles (npm run watch)"],
          [s("seed.ts"), "Adds a sample product (npm run seed)"],
          [s("run-order.ts"), "Runs one order by hand; --dry-run sends nothing"],
          [s("deploy-claims.ts / deploy-claims-v2.ts"), "Deploys a claims contract (--send to broadcast)"],
          [s("relayer-setup.ts"), "Shows the relayer address and balance"],
          [s("migrate-store.ts"), "Copies local data to Turso (--apply)"],
          [s("migrate-payees.ts"), "Re-adds payees on a new contract"],
          [s("vercel-env.ts"), "Copies deploy variables to Vercel (--apply)"],
          [s("altana-grant.ts"), "Creates the Altana session key and prints the policy"],
          [s("prove-unlisted.ts"), "Shows an unlisted payout reverting on-chain"],
          [s("reconcile-order.ts"), "Read-only: marks an order settled if it already paid on-chain"],
          [s("rematch-payment.ts"), "Points an open invoice at a payment that came in short"],
          [s("register.mts"), "Registers the ERC-8004 agent"],
        ]}
      />
      <Callout icon={IconHandStop} tone="yellow">
        Scripts that move funds or deploy print a dry run first. Nothing is broadcast until you pass the flag that says so.
      </Callout>
    </DocPage>
  );
}
