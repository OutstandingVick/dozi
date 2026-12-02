import { test } from "node:test";
import assert from "node:assert/strict";
import { z } from "zod";
import type Anthropic from "@anthropic-ai/sdk";
import { anthropicClient, createLlmClient, LlmOutputError } from "../lib/dozi/llm/client";

/** Stand-in for the SDK: returns whatever `parse` should resolve to, and records the request. */
function fakeSdk(result: unknown) {
  const calls: Record<string, unknown>[] = [];
  const client = { messages: { parse: async (req: Record<string, unknown>) => (calls.push(req), result) } } as unknown as Anthropic;
  return { client, calls };
}

const schema = z.object({ ok: z.boolean() });

test("no LLM_API_KEY means no client (regex fallback is used)", async () => {
  assert.equal(createLlmClient({}), null);
  assert.equal(createLlmClient({ LLM_API_KEY: "  " }), null);
  assert.throws(() => createLlmClient({ LLM_API_KEY: "k", LLM_PROVIDER: "mystery" }), /not supported/);
  assert.equal(createLlmClient({ LLM_API_KEY: "k" })?.provider, "anthropic:claude-opus-5-5");
});

test("returns schema-valid output and asks for structured output with no tools", async () => {
  const { client, calls } = fakeSdk({ stop_reason: "end_turn", parsed_output: { ok: true } });
  const llm = anthropicClient({ apiKey: "k", client });
  assert.deepEqual(await llm.json({ system: "s", user: "u", schema }), { ok: true });
  assert.equal(calls[0].tools, undefined);
  assert.ok((calls[0].output_config as { format?: unknown }).format);
});

test("refusals, missing output and schema mismatches all throw LlmOutputError", async () => {
  for (const result of [
    { stop_reason: "refusal", stop_details: { category: "cyber" }, parsed_output: null },
    { stop_reason: "max_tokens", parsed_output: null },
    { stop_reason: "end_turn", parsed_output: { ok: "yes" } },
  ]) {
    const llm = anthropicClient({ apiKey: "k", client: fakeSdk(result).client });
    await assert.rejects(llm.json({ system: "s", user: "u", schema }), LlmOutputError);
  }
});
