/**
 * Watch the agent wallet for USD₮ payments, match them to open invoices, and run the agent:
 * checks -> (hold | quote -> convert -> pay -> receipt). No manual command per order.
 *
 *   npx tsx scripts/watch.ts                 poll every 5 s (Ctrl+C to stop)
 *   npx tsx scripts/watch.ts --once          one poll, then exit
 *   npx tsx scripts/watch.ts --no-agent      only match payments (don't settle)
 *   WATCH_START_BLOCK=84300000               first-run start block (default: current head, no backfill)
 */
import "dotenv/config";
import { createDoziPublicClient } from "../lib/dozi/clients";
import { loadConfig } from "../lib/dozi/config";
import { createSigner } from "../lib/dozi/signer";
import { openDb } from "../lib/dozi/store/db";
import { matchTransfers, pollTransfers, type WatchClient } from "../lib/dozi/watcher";
import { resumeFailed, runAgent } from "../lib/dozi/agent";
import { liveAgentDeps } from "../lib/dozi/runtime";
import { createNotifier } from "../lib/dozi/notify";
import { payeeLabels } from "../lib/dozi/store/invites";
import { getProduct } from "../lib/dozi/store/products";
import { V1 } from "../lib/dozi/deployments";

const INTERVAL_MS = Number(process.env.WATCH_INTERVAL_MS ?? 5_000);

async function main() {
  const config = loadConfig();
  const client = createDoziPublicClient(config);
  const db = await openDb();
  const once = process.argv.includes("--once");
  const agentOn = !process.argv.includes("--no-agent");
  const notifier = createNotifier();
  const ownerUrl = process.env.OWNER_URL ?? "http://localhost:3000/owner";
  const publicUrl = (process.env.PUBLIC_URL ?? "http://localhost:3000").replace(/\/$/, "");
  const deps = agentOn ? await liveAgentDeps(config, db, (invoice, reasons, explanation) => notifier.held({ invoice, reasons, explanation, ownerUrl })) : undefined;
  if (deps) {
    deps.onSettled = async (invoice, receipt) => {
      const labels = await payeeLabels(db);
      const v1 = receipt.claimsContract.toLowerCase() === V1.address.toLowerCase();
      await notifier.payout({
        invoiceId: invoice.id,
        product: (await getProduct(db, invoice.productId))?.name ?? null,
        claims: receipt.payees.map((p) => ({
          claimId: p.claimId,
          amount: p.amount,
          label: labels.get(p.address.toLowerCase())?.label ?? null,
          phone: labels.get(p.address.toLowerCase())?.phone ?? null,
          url: `${publicUrl}/claim/${p.claimId}${v1 ? "?v=1" : ""}`,
        })),
      });
    };
  }
  // The wallet customers pay: the session's wallet in altana mode, the agent EOA otherwise.
  const agent = deps?.agent ?? (process.env.AGENT_ADDRESS as `0x${string}` | undefined) ?? createSigner(config).account.address;
  console.log(`paying wallet: ${agent}`);
  if (deps) console.log(`agent on · LLM: ${deps.llm?.provider ?? "none (regex checks only)"} · notify: ${notifier.channel} · mode ${config.AGENT_MODE}`);
  const startBlock = process.env.WATCH_START_BLOCK ? BigInt(process.env.WATCH_START_BLOCK) : undefined;

  console.log(`watching USD₮ transfers on ${config.CHAIN_ID}${once ? " (once)" : ` every ${INTERVAL_MS / 1000}s`}`);
  let stopping = false;
  process.on("SIGINT", () => {
    stopping = true;
    console.log("\nstopping after this poll…");
  });

  while (!stopping) {
    try {
      const { transfers, toBlock, commit } = await pollTransfers(client as unknown as WatchClient, db, agent, { startBlock });
      for (const r of await matchTransfers(db, transfers)) {
        const amt = `${r.transfer.value} atomic USD₮ from ${r.transfer.from} (${r.transfer.txHash})`;
        if (r.kind === "paid") console.log(`✔ invoice ${r.invoiceId} paid: ${amt}`);
        else if (r.kind === "replay") console.log(`· already handled: ${amt}`);
        else console.log(`? unmatched transfer: ${amt}`);
      }
      await commit();
      if (deps) {
        for (const r of [...(await resumeFailed(deps)), ...(await runAgent(deps))]) {
          console.log(`${r.status === "settled" ? "✔" : r.status === "held" ? "⏸" : "✖"} order ${r.invoiceId}: ${r.status}${r.reasons.length ? ` (${r.reasons.join("; ")})` : ""}`);
        }
      }
      if (transfers.length === 0 && once) console.log(`no new transfers up to block ${toBlock}`);
    } catch (e) {
      console.error(`poll failed (will retry): ${e instanceof Error ? e.message.split("\n")[0] : e}`);
    }
    if (once) break;
    await new Promise((r) => setTimeout(r, INTERVAL_MS));
  }
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
