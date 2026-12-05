import "dotenv/config";
import { createPublicClient, createWalletClient, http, parseAbi } from "viem";
import { privateKeyToAccount } from "viem/accounts";
import { celo } from "viem/chains";
import { verifyTx, withAttribution } from "@celo/attribution-tags";
import card from "../public/agent.json" with { type: "json" };

// Points Dozi's ERC-8004 registration at AGENT_URI. Dry-run by default; pass --send to broadcast.
const IDENTITY_REGISTRY = "0x8004A169FB4a3325136EB29fA0ceB6D2e539a432";
const abi = parseAbi([
  "function setAgentURI(uint256 agentId, string newURI)",
  "function tokenURI(uint256 tokenId) view returns (string)",
  "function ownerOf(uint256 tokenId) view returns (address)",
]);

const { AGENT_PRIVATE_KEY, AGENT_URI, ATTRIBUTION_TAG } = process.env;
if (!AGENT_PRIVATE_KEY || !AGENT_URI || !ATTRIBUTION_TAG) throw new Error("Set AGENT_PRIVATE_KEY, AGENT_URI and ATTRIBUTION_TAG in .env");

const agentId = BigInt(card.registrations[0].agentId);
const account = privateKeyToAccount(AGENT_PRIVATE_KEY as `0x${string}`);
const pub = createPublicClient({ chain: celo, transport: http() });

const [current, owner] = await Promise.all([
  pub.readContract({ address: IDENTITY_REGISTRY, abi, functionName: "tokenURI", args: [agentId] }),
  pub.readContract({ address: IDENTITY_REGISTRY, abi, functionName: "ownerOf", args: [agentId] }),
]);
console.log(`agent #${agentId} owner ${owner}, signer ${account.address}`);
console.log(`current URI: ${current}\nnew URI:     ${AGENT_URI}`);
if (current === AGENT_URI) process.exit(console.log("Already up to date.") ?? 0);

const { request } = await pub.simulateContract({ account, address: IDENTITY_REGISTRY, abi, functionName: "setAgentURI", args: [agentId, AGENT_URI] });
console.log("Simulation OK.");
if (!process.argv.includes("--send")) process.exit(console.log("Dry run only. Re-run with --send to broadcast.") ?? 0);

const wallet = createWalletClient({ account, chain: celo, transport: http() }).extend(withAttribution(ATTRIBUTION_TAG));
const hash = await wallet.writeContract(request);
await pub.waitForTransactionReceipt({ hash });
console.log(`tx: https://celoscan.io/tx/${hash}`);
const decoded = await verifyTx({ client: pub, hash });
console.log(`tag check: ${decoded?.codes.includes(ATTRIBUTION_TAG) ? "OK" : "MISSING"}`);
