/**
 * Plan the payee migration from DoziClaims v1 to v2. Read-only: it sends nothing.
 *
 *   npx tsx scripts/migrate-payees.ts
 *
 * Lists v1's current payees and which are missing on v2, and writes deployments/payee-migration.json.
 * The owner adds them on /owner ("Migrate payees from v1"), signing each addPayee in MetaMask.
 * No owner key is ever read from .env.
 */
import "dotenv/config";
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { getAddress } from "viem";
import { createDoziPublicClient } from "../lib/dozi/clients";
import { loadConfig } from "../lib/dozi/config";
import { payeeMigrationPlan } from "../lib/dozi/payeeMigration";

async function main() {
  const config = loadConfig();
  const v1 = JSON.parse(readFileSync("deployments/42220.json", "utf8"));
  if (!existsSync("deployments/42220-v2.json")) throw new Error("deploy v2 first: npx tsx scripts/deploy-claims-v2.ts --send");
  const v2 = JSON.parse(readFileSync("deployments/42220-v2.json", "utf8"));
  const client = createDoziPublicClient(config);
  const plan = await payeeMigrationPlan(client, { address: getAddress(v1.address), fromBlock: BigInt(v1.block) }, getAddress(v2.address));
  console.log(`v1 ${v1.address} payees: ${plan.v1Payees.join(", ") || "(none)"}`);
  console.log(`missing on v2 ${v2.address}: ${plan.missing.join(", ") || "(none)"}`);
  writeFileSync("deployments/payee-migration.json", JSON.stringify({ v1: v1.address, v2: v2.address, ...plan, checkedAt: new Date().toISOString() }, null, 2) + "\n");
  console.log(plan.missing.length ? "next: open /owner → \"Migrate payees from v1\" and confirm each addPayee in MetaMask." : "nothing to migrate.");
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message.split("\n")[0] : e);
  process.exit(1);
});
