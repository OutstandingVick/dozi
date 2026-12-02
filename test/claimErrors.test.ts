import { test } from "node:test";
import assert from "node:assert/strict";
import { explainClaimFailure } from "../lib/dozi/claimErrors";

test("relay failures become plain-language messages with the right follow-up", () => {
  assert.deepEqual(explainClaimFailure(400, "signature expired; sign again"), { message: "That took a bit long, so the approval expired. Tap Claim again.", retry: true });
  assert.match(explainClaimFailure(401).message, /Google account you joined with/);
  assert.equal(explainClaimFailure(409).refresh, true);
  assert.match(explainClaimFailure(423).message, /paused/);
  assert.match(explainClaimFailure(429).message, /few minutes/);
  assert.match(explainClaimFailure(404).message, /can't find/);
  assert.match(explainClaimFailure(500).message, /safe/);
  for (const s of [400, 401, 404, 409, 422, 423, 429, 500]) assert.doesNotMatch(explainClaimFailure(s).message, /0x|revert|EIP|signature/i);
});
