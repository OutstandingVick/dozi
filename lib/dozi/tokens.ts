import { erc20Abi, formatUnits, parseUnits, type Address, type Hash } from "viem";
import type { DoziPublicClient, TaggedWalletClient } from "./clients";

const decimalsCache = new Map<string, number>();

/** Token decimals, read on-chain once per token. Never hardcoded. */
export async function decimalsOf(client: DoziPublicClient, token: Address): Promise<number> {
  const key = `${client.chain?.id}:${token.toLowerCase()}`;
  const hit = decimalsCache.get(key);
  if (hit !== undefined) return hit;
  const d = await client.readContract({ address: token, abi: erc20Abi, functionName: "decimals" });
  decimalsCache.set(key, d);
  return d;
}

export function balanceOf(client: DoziPublicClient, token: Address, owner: Address): Promise<bigint> {
  return client.readContract({ address: token, abi: erc20Abi, functionName: "balanceOf", args: [owner] });
}

export function allowanceOf(client: DoziPublicClient, token: Address, owner: Address, spender: Address): Promise<bigint> {
  return client.readContract({ address: token, abi: erc20Abi, functionName: "allowance", args: [owner, spender] });
}

/** Human amount ("1250.5") to atomic units, using on-chain decimals. */
export async function toAtomic(client: DoziPublicClient, token: Address, amount: string): Promise<bigint> {
  return parseUnits(amount, await decimalsOf(client, token));
}

export async function fromAtomic(client: DoziPublicClient, token: Address, amount: bigint): Promise<string> {
  return formatUnits(amount, await decimalsOf(client, token));
}

/**
 * Make sure `spender` may pull at least `amount`. Resets a non-zero allowance to 0 first,
 * because USD₮-style tokens reject approve(non-zero -> non-zero). Returns the approval
 * tx hashes sent (empty when the allowance already covers it).
 */
export async function ensureAllowance(
  publicClient: DoziPublicClient,
  walletClient: TaggedWalletClient,
  token: Address,
  spender: Address,
  amount: bigint,
): Promise<Hash[]> {
  const owner = walletClient.account.address;
  const current = await allowanceOf(publicClient, token, owner, spender);
  if (current >= amount) return [];
  const hashes: Hash[] = [];
  if (current > 0n) {
    const reset = await walletClient.writeContract({ address: token, abi: erc20Abi, functionName: "approve", args: [spender, 0n] });
    await publicClient.waitForTransactionReceipt({ hash: reset });
    hashes.push(reset);
  }
  const hash = await walletClient.writeContract({ address: token, abi: erc20Abi, functionName: "approve", args: [spender, amount] });
  const receipt = await publicClient.waitForTransactionReceipt({ hash });
  if (receipt.status !== "success") throw new Error(`approve reverted: ${hash}`);
  hashes.push(hash);
  // Public RPCs are load-balanced. The next call (a simulation) may hit a node that hasn't seen
  // this block yet and fail with "insufficient allowance", so wait until the allowance is visible.
  await waitFor(async () => (await allowanceOf(publicClient, token, owner, spender)) >= amount, `allowance for ${spender}`);
  return hashes;
}

/** Poll `check` until it's true (default: up to ~30 s). */
export async function waitFor(check: () => Promise<boolean>, what: string, tries = 20, delayMs = 1_500): Promise<void> {
  for (let i = 0; i < tries; i++) {
    if (await check().catch(() => false)) return;
    await new Promise((r) => setTimeout(r, delayMs));
  }
  throw new Error(`timed out waiting for ${what}`);
}
