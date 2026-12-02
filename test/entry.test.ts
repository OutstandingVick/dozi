import { test } from "node:test";
import assert from "node:assert/strict";
import * as dozi from "../lib/dozi";

test("the package entry exposes only the four verbs and the guards", async () => {
  assert.deepEqual(Object.keys(dozi).sort(), ["checkCostSheet", "checkFundsCover", "checkNotDuplicate", "checkPayeesAllowlisted", "checkRate", "convert", "envReferenceRate", "pay", "quote", "receipt"]);
});
