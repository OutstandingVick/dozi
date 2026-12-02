import { http, type Hex } from "viem";
import { privateKeyToAccount } from "viem/accounts";
import { celo } from "viem/chains";
import { createTaggedWalletClient } from "./clients";

export class RelayerConfigError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "RelayerConfigError";
  }
}

const firstToken = (v: string | undefined) => v?.trim().split(/\s+/)[0];

/**
 * The relayer's wallet: submits makers' signed claims and pays their gas. It has its own key
 * (never the agent's), and like every Dozi wallet it is attribution-tagged.
 */
export function createRelayerWallet(env: Record<string, string | undefined> = process.env) {
  const key = firstToken(env.RELAYER_PRIVATE_KEY);
  if (!key || !/^0x[0-9a-fA-F]{64}$/.test(key)) throw new RelayerConfigError("RELAYER_PRIVATE_KEY is not set (run scripts/relayer-setup.ts)");
  const agentKey = firstToken(env.AGENT_PRIVATE_KEY);
  if (agentKey && agentKey.toLowerCase() === key.toLowerCase()) throw new RelayerConfigError("the relayer must not use the agent's key");
  const account = privateKeyToAccount(key as Hex);
  return createTaggedWalletClient({ account, chain: celo, transport: http(env.RPC_URL), attributionTag: env.ATTRIBUTION_TAG });
}

export type RelayerWallet = ReturnType<typeof createRelayerWallet>;
