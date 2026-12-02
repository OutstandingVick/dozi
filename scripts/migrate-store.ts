/**
 * Copy the local Dozi store (data/dozi.db) into the hosted Turso database.
 *
 *   npx tsx scripts/migrate-store.ts            dry run: count rows, write nothing
 *   npx tsx scripts/migrate-store.ts --apply    copy (re-runnable: existing rows are skipped)
 *
 * Needs TURSO_DATABASE_URL and TURSO_AUTH_TOKEN. Source: DOZI_DB or data/dozi.db.
 */
import "dotenv/config";
import { openDb } from "../lib/dozi/store/db";
import { copyStore } from "../lib/dozi/store/copy";

async function main() {
  const url = process.env.TURSO_DATABASE_URL;
  if (!url) throw new Error("set TURSO_DATABASE_URL and TURSO_AUTH_TOKEN (create a database at turso.tech)");
  const apply = process.argv.includes("--apply");
  const source = await openDb(process.env.DOZI_DB ?? "data/dozi.db");
  const target = await openDb(url, process.env.TURSO_AUTH_TOKEN);
  const report = await copyStore(source, target, { dryRun: !apply });
  for (const [t, r] of Object.entries(report)) console.log(`${t.padEnd(9)} ${r.read} rows${apply ? `, ${r.inserted} inserted` : ""}`);
  console.log(apply ? "done. Set the same TURSO_* vars on Vercel so /owner reads this store." : "dry run. Re-run with --apply to copy.");
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
