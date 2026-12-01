import { createPublicClient, createWalletClient, http, type Account, type Chain, type Transport } from "viem";
import { withAttribution } from "@celo/attribution-tags";
import { chainOf, type DoziConfig } from "./config";
import { createSigner, type DoziSigner } from "./signer";

export class MissingAttributionTagError extends Error {
  constructor() {
    super("ATTRIBUTION_TAG is not set. Dozi will not create a wallet client that sends untagged transactions.");
    this.name = "MissingAttributionTagError";
  }
}

/**
 * The only place in Dozi that creates a wallet client. Every client it returns is
 * extended with the ERC-8021 attribution tag, so every transaction carries it.
 */
export function createTaggedWalletClient(opts: {
  account: Account;
  chain: Chain;
  transport: Transport;
  attributionTag: string | undefined;
}) {
  const tag = opts.attributionTag?.trim();
  if (!tag) throw new MissingAttributionTagError();
  return createWalletClient({ account: opts.account, chain: opts.chain, transport: opts.transport }).extend(
    withAttribution(tag),
  );
}

export type TaggedWalletClient = ReturnType<typeof createTaggedWalletClient>;

export function createDoziPublicClient(config: DoziConfig) {
  return createPublicClient({ chain: chainOf(config), transport: http(config.RPC_URL) });
}

export type DoziPublicClient = ReturnType<typeof createDoziPublicClient>;

export function createDoziClients(config: DoziConfig, signer: DoziSigner = createSigner(config)) {
  const { account } = signer;
  const chain = chainOf(config);
  const publicClient = createDoziPublicClient(config);
  const walletClient = createTaggedWalletClient({
    account,
    chain,
    transport: http(config.RPC_URL),
    attributionTag: config.ATTRIBUTION_TAG,
  });
  return { publicClient, walletClient, account, signer };
}
