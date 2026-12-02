/**
 * Watch the agent wallet for USD₮ payments and match them to open invoices.
 *
 *   npx tsx scripts/watch.ts                 poll every 5 s (Ctrl+C to stop)
 *   npx tsx scripts/watch.ts --once          one poll, then exit
 *   WATCH_START_BLOCK=84300000               first-run start block (default: current head, no backfill)
 */
import "dotenv/config";
import { createDoziPublicClient } from "../lib/dozi/clients";
import { loadConfig } from "../lib/dozi/config";
import { createSigner } from "../lib/dozi/signer";
import { openDb } from "../lib/dozi/store/db";
import { matchTransfers, pollTransfers, type WatchClient } from "../lib/dozi/watcher";

const INTERVAL_MS = Number(process.env.WATCH_INTERVAL_MS ?? 5_000);

async function main() {
  const config = loadConfig();
  const client = createDoziPublicClient(config);
  const agent = createSigner(config).account.address;
  const db = openDb();
  const once = process.argv.includes("--once");
  const startBlock = process.env.WATCH_START_BLOCK ? BigInt(process.env.WATCH_START_BLOCK) : undefined;

  console.log(`watching USD₮ transfers to ${agent} on ${config.CHAIN_ID}${once ? " (once)" : ` every ${INTERVAL_MS / 1000}s`}`);
  let stopping = false;
  process.on("SIGINT", () => {
    stopping = true;
    console.log("\nstopping after this poll…");
  });

  while (!stopping) {
    try {
      const { transfers, toBlock, commit } = await pollTransfers(client as unknown as WatchClient, db, agent, { startBlock });
      for (const r of matchTransfers(db, transfers)) {
        const amt = `${r.transfer.value} atomic USD₮ from ${r.transfer.from} (${r.transfer.txHash})`;
        if (r.kind === "paid") console.log(`✔ invoice ${r.invoiceId} paid: ${amt}`);
        else if (r.kind === "replay") console.log(`· already handled: ${amt}`);
        else console.log(`? unmatched transfer: ${amt}`);
      }
      commit();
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
