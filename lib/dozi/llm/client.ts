import Anthropic from "@anthropic-ai/sdk";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import type { z } from "zod";

/**
 * Provider-agnostic, JSON-only LLM client. The LLM never gets tools and never touches money:
 * it only returns data that matches a schema. Anything else is an LlmOutputError, which
 * callers must treat as "suspicious" (fail closed).
 */
export interface LlmClient {
  readonly provider: string;
  json<T>(opts: { system: string; user: string; schema: z.ZodType<T>; maxTokens?: number }): Promise<T>;
}

export class LlmOutputError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "LlmOutputError";
  }
}

export const DEFAULT_ANTHROPIC_MODEL = "claude-opus-5-5";

export function anthropicClient(opts: { apiKey: string; model?: string; client?: Anthropic }): LlmClient {
  const client = opts.client ?? new Anthropic({ apiKey: opts.apiKey });
  const model = opts.model ?? DEFAULT_ANTHROPIC_MODEL;
  return {
    provider: `anthropic:${model}`,
    async json({ system, user, schema, maxTokens = 2_048 }) {
      const res = await client.messages.parse({
        model,
        max_tokens: maxTokens,
        // Short classification/extraction: low effort is enough and keeps latency down.
        output_config: { effort: "low", format: zodOutputFormat(schema) },
        system,
        messages: [{ role: "user", content: user }],
      });
      // A refusal or unparseable output is not data. Callers treat this as suspicious.
      if (res.stop_reason === "refusal") throw new LlmOutputError(`model refused (${res.stop_details?.category ?? "unknown"})`);
      if (res.parsed_output == null) throw new LlmOutputError(`no schema-valid output (stop_reason ${res.stop_reason})`);
      const checked = schema.safeParse(res.parsed_output);
      if (!checked.success) throw new LlmOutputError(`output failed schema: ${checked.error.issues[0]?.message}`);
      return checked.data;
    },
  };
}

/**
 * Build the configured client from env, or null when no LLM_API_KEY is set (callers then use
 * the regex fallback). LLM_PROVIDER defaults to "anthropic"; LLM_MODEL overrides the model.
 */
export function createLlmClient(env: Record<string, string | undefined> = process.env): LlmClient | null {
  const apiKey = env.LLM_API_KEY?.trim();
  if (!apiKey) return null;
  const provider = (env.LLM_PROVIDER ?? "anthropic").toLowerCase();
  switch (provider) {
    case "anthropic":
      return anthropicClient({ apiKey, model: env.LLM_MODEL });
    default:
      throw new Error(`LLM_PROVIDER=${provider} is not supported yet (supported: anthropic)`);
  }
}
