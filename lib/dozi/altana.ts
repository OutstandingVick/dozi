import { existsSync, readFileSync } from "node:fs";
import { encodeFunctionData, type Abi, type Address, type Hash, type Hex } from "viem";
import type { DoziPublicClient, TaggedWalletClient } from "./clients";
import type { DoziConfig } from "./config";
import { AltanaNotReadyError } from "./signer";

/**
 * Altana session-key signing (AGENT_MODE=altana). The agent never holds the wallet's admin key:
 * it holds only a session key whose on-chain policy allows exactly the calls Dozi's verbs make.
 */

export { APPROVE_SIG, CREATE_CLAIMS_SIG, doziMandate, mandateAllows, type MandateCalls, type MandateInput } from "./altanaMandate";
import { mandateAllows, type MandateCalls } from "./altanaMandate";

export type AltanaExecute = (calls: { to: Address; data?: Hex; value?: bigint }[]) => Promise<{ transactionHash?: Hash; status: string }>;

export class AltanaExecuteError extends Error {
  constructor(message: string, readonly hash?: Hash) {
    super(message);
    this.name = "AltanaExecuteError";
  }
}

/**
 * A wallet client for Dozi's verbs that sends through an Altana session instead of a raw key.
 * It implements only what the verbs use: `account.address`, `sendTransaction`, `writeContract`.
 * Calls outside the mandate are refused before they reach the relay.
 */
export function altanaWalletClient(opts: { address: Address; execute: AltanaExecute; mandate: MandateCalls }): TaggedWalletClient {
  async function send(call: { to: Address; data?: Hex; value?: bigint }): Promise<Hash> {
    if ((call.value ?? 0n) !== 0n) throw new AltanaExecuteError("Dozi never sends native value");
    if (!mandateAllows(opts.mandate, call)) throw new AltanaExecuteError(`call to ${call.to} (${call.data?.slice(0, 10)}) is outside the Altana mandate`);
    const res = await opts.execute([{ to: call.to, data: call.data, value: 0n }]);
    if (res.status !== "CONFIRMED" || !res.transactionHash) throw new AltanaExecuteError(`Altana execute ${res.status}`, res.transactionHash);
    return res.transactionHash;
  }
  const client = {
    account: { address: opts.address, type: "json-rpc" as const },
    sendTransaction: (args: { to: Address; data?: Hex; value?: bigint }) => send(args),
    writeContract: (args: { address: Address; abi: Abi; functionName: string; args?: readonly unknown[] }) =>
      send({ to: args.address, data: encodeFunctionData({ abi: args.abi, functionName: args.functionName, args: args.args } as never) }),
  };
  // The verbs only touch the members above; the cast keeps their signatures unchanged.
  return client as unknown as TaggedWalletClient;
}

export const SESSION_FILE = "data/altana-session.json";

/**
 * Load the granted session (data/altana-session.json + ALTANA_SESSION_KEY) and return a wallet
 * client for the verbs. Every relayed tx is tagged with ATTRIBUTION_TAG via Altana's appCode.
 */
export async function loadAltanaWallet(config: DoziConfig, env: Record<string, string | undefined> = process.env): Promise<{ walletClient: TaggedWalletClient; address: Address; expiry: number }> {
  const file = env.ALTANA_SESSION_FILE ?? SESSION_FILE;
  const key = env.ALTANA_SESSION_KEY?.trim().split(/\s+/)[0] as Hex | undefined;
  if (!existsSync(file) || !key) throw new AltanaNotReadyError();
  // ESM-only package: load it dynamically so CommonJS callers (tsx scripts) can use this module.
  const sdk = await import("@altananetwork/sdk");
  const stored = JSON.parse(readFileSync(file, "utf8"));
  if (stored.revokedAt) throw new Error(`the Altana session was revoked by the owner at ${stored.revokedAt}; Dozi will not sign`);
  const session = sdk.deserializeSession(stored, sdk.signerFromPrivateKey(key));
  if (session.expiry * 1000 <= Date.now()) throw new Error(`Altana session expired at ${new Date(session.expiry * 1000).toISOString()}; grant a new one`);
  const client = sdk.createClient({ chains: [sdk.CELO], appCode: config.ATTRIBUTION_TAG });
  const mandate = (stored.permissions?.calls ?? []) as MandateCalls;
  const walletClient = altanaWalletClient({
    address: session.walletAddress,
    mandate,
    execute: (calls) => client.execute({ session, calls, chainId: 42220 }),
  });
  return { walletClient, address: session.walletAddress, expiry: session.expiry };
}

export type { DoziPublicClient };
