import { createDoziClients, createDoziPublicClient } from "./clients";
import { loadAltanaWallet } from "./altana";
import { ADDRESSES, type DoziConfig } from "./config";
import { readClaims } from "./doziClaims";
import { envReferenceRate } from "./guards";
import { createLlmClient } from "./llm/client";
import type { Db } from "./store/db";
import { createTextileClient } from "./textile";
import { decimalsOf } from "./tokens";
import { verbExecutor, type SettleDeps } from "./agent";
import type { Invoice } from "./store/invoices";
import type { Address } from "viem";

/** Wire the agent to Celo mainnet: tagged clients, Textile, DoziClaims, LLM (optional). */
export async function liveAgentDeps(
  config: DoziConfig,
  db: Db,
  onHold?: (invoice: Invoice, reasons: string[], explanation: string) => Promise<void> | void,
): Promise<SettleDeps & { agent: Address }> {
  if (!config.DOZI_CLAIMS_ADDRESS) throw new Error("set DOZI_CLAIMS_ADDRESS");
  const { publicClient, walletClient } =
    config.AGENT_MODE === "altana"
      ? { publicClient: createDoziPublicClient(config), walletClient: (await loadAltanaWallet(config)).walletClient }
      : createDoziClients(config);
  const decimals = { usdt: await decimalsOf(publicClient, ADDRESSES.usdt), cngn: await decimalsOf(publicClient, ADDRESSES.cngn) };
  return {
    agent: walletClient.account.address,
    db,
    llm: createLlmClient(),
    claims: readClaims(config.DOZI_CLAIMS_ADDRESS, publicClient),
    decimals,
    referenceRate: envReferenceRate(config.REFERENCE_NGN_PER_USDT),
    maxRateBps: config.MAX_RATE_DEVIATION_BPS,
    onHold,
    exec: verbExecutor({
      publicClient,
      walletClient,
      textile: createTextileClient(),
      chainId: config.CHAIN_ID,
      claimsAddress: config.DOZI_CLAIMS_ADDRESS,
      attributionTag: config.ATTRIBUTION_TAG,
      decimals,
    }),
  };
}
