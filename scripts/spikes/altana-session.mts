// Spike: Altana smart wallet + scoped session key on Celo mainnet.
// Run: npx tsx scripts/spikes/altana-session.mts            (wallet address + fee quote only, no tx)
//      npx tsx scripts/spikes/altana-session.mts --execute  (grant session, then revoke it; pays KeyStore + relay fees)
import "dotenv/config";
import { CELO, createClient, formatQuoteLine, serializeSession, signerFromPrivateKey } from "@altananetwork/sdk";
import { formatUnits, type Address, type Hex } from "viem";

const USDT: Address = "0x48065fbBE25f71C9282ddf5e1cD6D6A887483D5e";
const TEXTILE_REACTOR: Address = "0xa9AA0a64769cBed4d3B1Ceb4Df01CdE915C235b3";
const EXECUTE = process.argv.includes("--execute");

const key = (process.env.ALTANA_ADMIN_KEY ?? process.env.AGENT_PRIVATE_KEY) as Hex | undefined;
if (!key) throw new Error("Set ALTANA_ADMIN_KEY (or AGENT_PRIVATE_KEY) in .env");

const client = createClient({ chains: [CELO] });
const admin = signerFromPrivateKey(key);
const wallet = await client.createWallet({ signer: admin });
console.log(`smart wallet: ${wallet.address} (counterfactual until first tx)`);

// Mandate: 5 USDT/day cap, may only call USDT (approve/transfer) and the Textile reactor, 7-day expiry.
const opts = {
  wallet,
  signer: admin,
  permissions: {
    calls: [
      { to: USDT, signature: "approve(address,uint256)" },
      { to: USDT, signature: "transfer(address,uint256)" },
      { to: TEXTILE_REACTOR },
    ],
    spend: [{ limit: 5_000_000n, period: "day" as const, token: USDT }],
  },
  expiry: Math.floor(Date.now() / 1000) + 7 * 24 * 60 * 60,
};

const quote = await client.quoteGrantSession(opts);
console.log("grant cost:");
for (const line of quote.lines) console.log("  " + formatQuoteLine(line, CELO));
for (const b of quote.balances) console.log(`  ${b.symbol}: have ${formatUnits(b.balance, b.decimals)}, need ${formatUnits(b.needed, b.decimals)}`);
if (!quote.complete) console.log("  (incomplete: some legs are priced only after the registry write)");
if (!EXECUTE) { console.log("quote only. Fund the smart wallet, then re-run with --execute."); process.exit(0); }

const session = await client.grantSession(opts);
console.log(`grant ${session.status}: https://celoscan.io/tx/${session.transactionHash}`);
console.log(`session keyId ${session.keyId}, expires ${new Date(session.expiry * 1000).toISOString()}`);
console.log("serialized:", JSON.stringify(serializeSession(session)).slice(0, 120) + "...");

const revoked = await client.revokeSession({ wallet, signer: admin, session });
console.log(`revoke ${revoked.status}: https://celoscan.io/tx/${revoked.transactionHash}`);
