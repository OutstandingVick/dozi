import { test } from "node:test";
import assert from "node:assert/strict";
import * as dozi from "../lib/dozi";

test("the package entry exposes only the four verbs", () => {
  assert.deepEqual(Object.keys(dozi).sort(), ["convert", "pay", "quote", "receipt"]);
});
