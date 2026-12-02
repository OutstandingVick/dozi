/**
 * Copy the deploy variables from .env to Vercel (production). Dry run by default.
 *
 *   npx tsx scripts/vercel-env.ts            show what would be set (values hidden)
 *   npx tsx scripts/vercel-env.ts --apply    set them with `vercel env add` (overwrites)
 *
 * Never sends the agent, Altana or test-payee keys: the agent runs on your machine, not Vercel.
 */
import "dotenv/config";
import { execFileSync } from "node:child_process";
import { ENV_SPEC, NEVER_DEPLOY } from "../lib/dozi/deployCheck";

const apply = process.argv.includes("--apply");
let missing = 0;
for (const v of ENV_SPEC) {
  const value = process.env[v.key]?.trim().split(/\s+#/)[0];
  if (!value) {
    if (v.required) missing++;
    console.log(`${v.required ? "✖ missing " : "· skip    "} ${v.key.padEnd(32)} ${v.feature}`);
    continue;
  }
  console.log(`${apply ? "→ set     " : "✔ would set"} ${v.key.padEnd(32)} ${v.secret ? "(secret)" : value.length > 40 ? value.slice(0, 12) + "…" : value}`);
  if (apply) {
    try {
      execFileSync("npx", ["vercel", "env", "rm", v.key, "production", "--yes"], { stdio: "ignore" });
    } catch {
      // not set yet
    }
    execFileSync("npx", ["vercel", "env", "add", v.key, "production"], { input: value, stdio: ["pipe", "ignore", "inherit"] });
  }
}
console.log(`\nnever sent: ${NEVER_DEPLOY.join(", ")}`);
if (missing) console.log(`${missing} required variable(s) missing in .env (see docs/deploy.md).`);
console.log(apply ? "done. Redeploy: npx vercel --prod (or push to main)." : "dry run. Re-run with --apply to set them on Vercel.");
