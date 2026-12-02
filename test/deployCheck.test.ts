import { test } from "node:test";
import assert from "node:assert/strict";
import { deployStatus, ENV_SPEC } from "../lib/dozi/deployCheck";

test("deploy status lists missing required vars and flags agent keys on Vercel, never values", () => {
  const all = Object.fromEntries(ENV_SPEC.filter((v) => v.required).map((v) => [v.key, "x"]));
  assert.equal(deployStatus(all).ready, true);
  const { RELAYER_PRIVATE_KEY: _drop, ...noRelayer } = all;
  void _drop;
  const s = deployStatus(noRelayer);
  assert.equal(s.ready, false);
  assert.deepEqual(s.missing, ["RELAYER_PRIVATE_KEY"]);
  const leaked = deployStatus({ ...all, VERCEL: "1", AGENT_PRIVATE_KEY: "0xsecret" });
  assert.deepEqual(leaked.shouldNotBeHere, ["AGENT_PRIVATE_KEY"]);
  assert.equal(leaked.ready, false);
  assert.ok(!JSON.stringify(leaked).includes("0xsecret"));
});
