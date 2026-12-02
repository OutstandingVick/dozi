/**
 * Prepare Dozi's Altana mandate. Nothing is sent and no fees are paid here.
 *
 *   npx tsx scripts/altana-grant.ts
 *
 * 1. Makes sure Dozi has a session key (ALTANA_SESSION_KEY in .env; generated if missing, never printed).
 * 2. Prints the exact policy the owner will grant: allowed calls, daily caps, expiry.
 * 3. The grant itself is signed by the OWNER's passkey (Altana's admin can't be MetaMask), so it
 *    happens on /owner: "Create passkey wallet" -> fee quote -> "Confirm grant". The page shows the
 *    exact CELO cost from Altana's quote before you confirm.
 */
import "dotenv/config";
import { appendFileSync, readFileSync } from "node:fs";
import { generatePrivateKey } from "viem/accounts";
import { loadConfig } from "../lib/dozi/config";
import { mandateFromEnv, mandateJson } from "../lib/dozi/altanaMandate";
import { readSessionRecord, sessionKeyInfo } from "../lib/dozi/altanaStore";

const config = loadConfig();
if (!config.DOZI_CLAIMS_ADDRESS) throw new Error("set DOZI_CLAIMS_ADDRESS");

let info = sessionKeyInfo();
if (!info) {
  const key = generatePrivateKey();
  const env = readFileSync(".env", "utf8");
  appendFileSync(".env", `${env.endsWith("\n") ? "" : "\n"}# Altana session key (held by the agent; the owner's passkey authorizes it)\nALTANA_SESSION_KEY=${key}\n`);
  info = sessionKeyInfo({ ALTANA_SESSION_KEY: key })!;
  console.log("generated a new Dozi session key and saved it to .env (ALTANA_SESSION_KEY)");
}

const mandate = mandateJson(mandateFromEnv(config.DOZI_CLAIMS_ADDRESS, process.env));
console.log(`\nsession key address  ${info.address}`);
console.log(`session public key   ${info.publicKey.slice(0, 20)}…`);
console.log(`\npolicy the owner will grant:`);
for (const c of mandate.permissions.calls) console.log(`  allow  ${"to" in c ? c.to : "*"}${"signature" in c && c.signature ? `  ${c.signature}` : "  (any function)"}`);
for (const s of mandate.permissions.spend) console.log(`  cap    ${Number(s.limit) / 1e6} per ${s.period} of ${s.token}`);
console.log(`  expiry ${new Date(mandate.expiry * 1000).toISOString()}`);
console.log(`
cost: Phase 0 quoted ~18.6 CELO (two KeyStore registrations + relay fee). The exact figure comes
from Altana's quote on /owner, before you confirm. It is paid from the passkey wallet, so fund
that wallet with CELO first.`);

const rec = readSessionRecord();
if (rec) console.log(`\ncurrent session: wallet ${rec.walletAddress}, ${rec.revokedAt ? `REVOKED ${rec.revokedAt}` : `expires ${new Date(rec.expiry * 1000).toISOString()}`}`);
console.log(`\nnext: npm run dev, open http://localhost:3000/owner, connect MetaMask (owner) and use "Altana mandate".`);
