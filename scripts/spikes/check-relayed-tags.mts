// Read-only: do relayed (Orchestrator) txs on Celo carry ERC-8021 tags that verifyTx can read?
import { verifyTx } from "@celo/attribution-tags";
import { parseAttribution } from "@altananetwork/sdk";
import { createPublicClient, http, type Hash } from "viem";
import { celo } from "viem/chains";

const c = createPublicClient({ chain: celo, transport: http() });
for (const h of process.argv.slice(2) as Hash[]) {
  const tx = await c.getTransaction({ hash: h });
  const v = await verifyTx({ client: c, hash: h }).catch((e: Error) => `ERR ${e.message}`);
  console.log(h.slice(0, 10), "| to", tx.to, "| altana parse:", JSON.stringify(parseAttribution(tx.input)?.codes), "| verifyTx:", JSON.stringify(v));
}
