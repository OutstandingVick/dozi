import "dotenv/config";
import { createPublicClient, createWalletClient, http, parseAbi, parseEventLogs } from "viem";
import { privateKeyToAccount } from "viem/accounts";
import { celo } from "viem/chains";
import { verifyTx, withAttribution } from "@celo/attribution-tags";

// ERC-8004 Identity Registry on Celo mainnet (chain 42220)
const IDENTITY_REGISTRY = "0x8004A169FB4a3325136EB29fA0ceB6D2e539a432";

const abi = parseAbi([
  "function register(string agentURI) returns (uint256 agentId)",
  "event Registered(uint256 indexed agentId, string agentURI, address indexed owner)",
]);

const { AGENT_PRIVATE_KEY, AGENT_URI, ATTRIBUTION_TAG } = process.env;
if (!AGENT_PRIVATE_KEY || !AGENT_URI || !ATTRIBUTION_TAG) {
  throw new Error("Set AGENT_PRIVATE_KEY, AGENT_URI and ATTRIBUTION_TAG in .env");
}

const account = privateKeyToAccount(AGENT_PRIVATE_KEY as `0x${string}`);
const publicClient = createPublicClient({ chain: celo, transport: http() });
const wallet = createWalletClient({ account, chain: celo, transport: http() }).extend(
  withAttribution(ATTRIBUTION_TAG),
);

console.log(`Registering ${AGENT_URI} from ${account.address}...`);
const { request } = await publicClient.simulateContract({
  account,
  address: IDENTITY_REGISTRY,
  abi,
  functionName: "register",
  args: [AGENT_URI],
});
const hash = await wallet.writeContract(request);
const receipt = await publicClient.waitForTransactionReceipt({ hash });
const [event] = parseEventLogs({ abi, logs: receipt.logs, eventName: "Registered" });

console.log(`tx: https://celoscan.io/tx/${hash}`);
console.log(`agentId: ${event?.args.agentId ?? "(see tx logs)"}`);

const decoded = await verifyTx({ client: publicClient, hash });
console.log(`tag check: ${decoded?.codes.includes(ATTRIBUTION_TAG) ? "OK" : "MISSING"}`);
