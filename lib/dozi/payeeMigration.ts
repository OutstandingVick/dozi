import { parseAbiItem, type Address } from "viem";
import type { DoziPublicClient } from "./clients";

const PAYEE_ADDED = parseAbiItem("event PayeeAdded(address indexed payee)");
const PAYEE_REMOVED = parseAbiItem("event PayeeRemoved(address indexed payee)");
const IS_PAYEE = [{ type: "function", name: "isPayee", stateMutability: "view", inputs: [{ name: "", type: "address" }], outputs: [{ type: "bool" }] }] as const;

type LogClient = Pick<DoziPublicClient, "getBlockNumber" | "getLogs" | "readContract">;

/** The current payee allowlist of a DoziClaims contract, rebuilt from its events (oldest first). */
export async function currentPayees(client: LogClient, contract: Address, fromBlock: bigint, maxRange = 4_999n): Promise<Address[]> {
  const head = await client.getBlockNumber();
  const events: { block: bigint; index: number; payee: Address; added: boolean }[] = [];
  for (let from = fromBlock; from <= head; from += maxRange + 1n) {
    const to = from + maxRange > head ? head : from + maxRange;
    const [added, removed] = await Promise.all([
      client.getLogs({ address: contract, event: PAYEE_ADDED, fromBlock: from, toBlock: to }),
      client.getLogs({ address: contract, event: PAYEE_REMOVED, fromBlock: from, toBlock: to }),
    ]);
    for (const l of added) events.push({ block: l.blockNumber!, index: l.logIndex!, payee: l.args.payee!, added: true });
    for (const l of removed) events.push({ block: l.blockNumber!, index: l.logIndex!, payee: l.args.payee!, added: false });
  }
  events.sort((a, b) => (a.block === b.block ? a.index - b.index : a.block < b.block ? -1 : 1));
  const set = new Map<string, Address>();
  for (const e of events) {
    if (e.added) set.set(e.payee.toLowerCase(), e.payee);
    else set.delete(e.payee.toLowerCase());
  }
  // Confirm against contract state (events and state must agree).
  const out: Address[] = [];
  for (const p of set.values()) if (await client.readContract({ address: contract, abi: IS_PAYEE, functionName: "isPayee", args: [p] })) out.push(p);
  return out;
}

/** Which v1 payees still need adding on v2. */
export async function payeeMigrationPlan(client: LogClient, v1: { address: Address; fromBlock: bigint }, v2: Address) {
  const v1Payees = await currentPayees(client, v1.address, v1.fromBlock);
  const missing: Address[] = [];
  for (const p of v1Payees) if (!(await client.readContract({ address: v2, abi: IS_PAYEE, functionName: "isPayee", args: [p] }))) missing.push(p);
  return { v1Payees, missing };
}
