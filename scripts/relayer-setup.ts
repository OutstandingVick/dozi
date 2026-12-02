/**
 * Create the relayer wallet (submits makers' gasless claims and pays their gas).
 *
 *   npx tsx scripts/relayer-setup.ts
 *
 * Generates RELAYER_PRIVATE_KEY into .env if missing (never printed), then prints the address and
 * its CELO balance. Fund it with a little CELO (each claim costs roughly 0.01–0.02 CELO).
 */
import "dotenv/config";
import { appendFileSync, readFileSync } from "node:fs";
import { createPublicClient, formatEther, http } from "viem";
import { generatePrivateKey } from "viem/accounts";
import { celo } from "viem/chains";
import { createRelayerWallet } from "../lib/dozi/relayer";

async function main() {
  if (!process.env.RELAYER_PRIVATE_KEY?.trim()) {
    const key = generatePrivateKey();
    const env = readFileSync(".env", "utf8");
    appendFileSync(".env", `${env.endsWith("\n") ? "" : "\n"}# Relayer for gasless claims (separate from the agent key)\nRELAYER_PRIVATE_KEY=${key}\n`);
    process.env.RELAYER_PRIVATE_KEY = key;
    console.log("generated RELAYER_PRIVATE_KEY in .env");
  }
  const wallet = createRelayerWallet();
  const balance = await createPublicClient({ chain: celo, transport: http() }).getBalance({ address: wallet.account.address });
  console.log(`relayer ${wallet.account.address} · ${formatEther(balance)} CELO`);
  console.log("Set the same RELAYER_PRIVATE_KEY on Vercel (server-only, never NEXT_PUBLIC_).");
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
