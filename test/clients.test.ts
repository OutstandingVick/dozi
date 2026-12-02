import { test } from "node:test";
import assert from "node:assert/strict";
import { custom, parseTransaction, type Hex } from "viem";
import { privateKeyToAccount, generatePrivateKey } from "viem/accounts";
import { celo } from "viem/chains";
import { toDataSuffix } from "@celo/attribution-tags";
import { createTaggedWalletClient, MissingAttributionTagError } from "../lib/dozi/clients";
import { ConfigError, loadConfig } from "../lib/dozi/config";

const key = generatePrivateKey();
const account = privateKeyToAccount(key);
const TAG = "celo_ed5ff827b4f9";

/** Fake RPC that records the raw transaction instead of broadcasting it. */
function recordingTransport() {
  const sent: Hex[] = [];
  const transport = custom({
    async request({ method, params }: { method: string; params?: unknown[] }) {
      switch (method) {
        case "eth_chainId":
          return "0xa4ec";
        case "eth_getTransactionCount":
          return "0x0";
        case "eth_estimateGas":
          return "0x5208";
        case "eth_gasPrice":
        case "eth_maxPriorityFeePerGas":
          return "0x3b9aca00";
        case "eth_getBlockByNumber":
          return { baseFeePerGas: "0x3b9aca00", number: "0x1", timestamp: "0x1", transactions: [] };
        case "eth_sendRawTransaction":
          sent.push((params as Hex[])[0]);
          return "0x" + "ab".repeat(32);
        default:
          throw new Error(`unexpected RPC ${method}`);
      }
    },
  });
  return { transport, sent };
}

for (const missing of [undefined, "", "   "]) {
  test(`refuses to create a wallet client when the tag is ${JSON.stringify(missing)}`, async () => {
    const { transport } = recordingTransport();
    assert.throws(
      () => createTaggedWalletClient({ account, chain: celo, transport, attributionTag: missing }),
      MissingAttributionTagError,
    );
  });
}

test("config refuses to load without ATTRIBUTION_TAG and does not leak the key", async () => {
  assert.throws(
    () => loadConfig({ AGENT_PRIVATE_KEY: key }),
    (err: unknown) => err instanceof ConfigError && /ATTRIBUTION_TAG/.test(err.message) && !err.message.includes(key),
  );
});

test("config accepts a valid tag and defaults to Celo mainnet in eoa mode", async () => {
  const cfg = loadConfig({ ATTRIBUTION_TAG: TAG, AGENT_PRIVATE_KEY: key });
  assert.equal(cfg.CHAIN_ID, 42220);
  assert.equal(cfg.AGENT_MODE, "eoa");
});

test("every transaction from the wallet client ends with the attribution suffix", async () => {
  const { transport, sent } = recordingTransport();
  const wallet = createTaggedWalletClient({ account, chain: celo, transport, attributionTag: TAG });
  await wallet.sendTransaction({ to: account.address, value: 0n });
  await wallet.sendTransaction({ to: account.address, data: "0x095ea7b3", value: 0n });

  assert.equal(sent.length, 2);
  const suffix = toDataSuffix(TAG).slice(2).toLowerCase();
  for (const raw of sent) {
    const tx = parseTransaction(raw);
    assert.ok(tx.data?.toLowerCase().endsWith(suffix), `missing tag suffix in ${tx.data}`);
  }
  assert.ok(parseTransaction(sent[1]).data?.startsWith("0x095ea7b3"));
});

test("altana mode refuses to start instead of faking a session key", async () => {
  const { createSigner, AltanaNotReadyError } = await import("../lib/dozi/signer");
  const cfg = loadConfig({ ATTRIBUTION_TAG: TAG, AGENT_PRIVATE_KEY: key, AGENT_MODE: "altana" });
  assert.throws(() => createSigner(cfg), AltanaNotReadyError);
  assert.equal(createSigner(loadConfig({ ATTRIBUTION_TAG: TAG, AGENT_PRIVATE_KEY: key })).account.address, account.address);
});
