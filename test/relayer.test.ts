import { test } from "node:test";
import assert from "node:assert/strict";
import { generatePrivateKey, privateKeyToAccount } from "viem/accounts";
import { createRelayerWallet, RelayerConfigError } from "../lib/dozi/relayer";
import { MissingAttributionTagError } from "../lib/dozi/clients";

const TAG = "celo_0fa20309f0d2";

test("relayer wallet: own key, tagged, never the agent's key", () => {
  const key = generatePrivateKey();
  const w = createRelayerWallet({ RELAYER_PRIVATE_KEY: key, AGENT_PRIVATE_KEY: generatePrivateKey(), ATTRIBUTION_TAG: TAG });
  assert.equal(w.account.address, privateKeyToAccount(key).address);
  assert.throws(() => createRelayerWallet({ ATTRIBUTION_TAG: TAG }), RelayerConfigError);
  assert.throws(() => createRelayerWallet({ RELAYER_PRIVATE_KEY: key, AGENT_PRIVATE_KEY: key, ATTRIBUTION_TAG: TAG }), /agent's key/);
  assert.throws(() => createRelayerWallet({ RELAYER_PRIVATE_KEY: key }), MissingAttributionTagError);
});
