import { timingSafeEqual } from "node:crypto";

/** The key a request presented: `Authorization: Bearer <key>` or `x-api-key: <key>`. */
export function presentedKey(headers: Headers): string | undefined {
  const auth = headers.get("authorization");
  if (auth?.toLowerCase().startsWith("bearer ")) return auth.slice(7).trim();
  return headers.get("x-api-key")?.trim() || undefined;
}

/** Fails closed: no configured key means every request is refused. */
export function checkApiKey(headers: Headers, expected: string | undefined): { ok: true } | { ok: false; status: 401 | 503; error: string } {
  if (!expected || expected.length < 16) return { ok: false, status: 503, error: "MCP endpoint is not configured" };
  const got = presentedKey(headers);
  if (!got) return { ok: false, status: 401, error: "missing API key" };
  const a = Buffer.from(got);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return { ok: false, status: 401, error: "invalid API key" };
  return { ok: true };
}
