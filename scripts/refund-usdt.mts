import "dotenv/config";
import { createPublicClient, createWalletClient, formatUnits, http, parseAbi, parseUnits, getAddress } from "viem";
import { privateKeyToAccount } from "viem/accounts";
import { celo } from "viem/chains";
import { verifyTx, withAttribution } from "@celo/attribution-tags";

// Sends USD₮ from Dozi's agent wallet back to an address. Dry run by default; pass --send to broadcast.
// Usage: npx tsx scripts/refund-usdt.mts <to> [amount|all] [--send]
const USDT = "0x48065fbbe25f71c9282ddf5e1cd6d6a887483d5e";
const abi = parseAbi(["function balanceOf(address) view returns (uint256)", "function transfer(address to, uint256 value) returns (bool)"]);

const { AGENT_PRIVATE_KEY, ATTRIBUTION_TAG } = process.env;
if (!AGENT_PRIVATE_KEY || !ATTRIBUTION_TAG) throw new Error("Set AGENT_PRIVATE_KEY and ATTRIBUTION_TAG in .env");
const [toArg, amountArg = "all"] = process.argv.slice(2).filter((a) => !a.startsWith("--"));
if (!toArg) throw new Error("Usage: npx tsx scripts/refund-usdt.mts <to> [amount|all] [--send]");
const to = getAddress(toArg);

const account = privateKeyToAccount(AGENT_PRIVATE_KEY as `0x${string}`);
const pub = createPublicClient({ chain: celo, transport: http() });
const balance = await pub.readContract({ address: USDT, abi, functionName: "balanceOf", args: [account.address] });
const value = amountArg === "all" ? balance : parseUnits(amountArg, 6);
console.log(`from ${account.address} (balance ${formatUnits(balance, 6)} USD₮)\nto   ${to}\nsend ${formatUnits(value, 6)} USD₮`);
if (value === 0n || value > balance) throw new Error("Amount is zero or more than the balance.");

const { request } = await pub.simulateContract({ account, address: USDT, abi, functionName: "transfer", args: [to, value] });
console.log("Simulation OK.");
if (!process.argv.includes("--send")) process.exit(console.log("Dry run only. Re-run with --send to broadcast.") ?? 0);

const wallet = createWalletClient({ account, chain: celo, transport: http() }).extend(withAttribution(ATTRIBUTION_TAG));
const hash = await wallet.writeContract(request);
await pub.waitForTransactionReceipt({ hash });
console.log(`tx: https://celoscan.io/tx/${hash}`);
const decoded = await verifyTx({ client: pub, hash });
console.log(`tag check: ${decoded?.codes.includes(ATTRIBUTION_TAG) ? "OK" : "MISSING"}`);
