/** Public origin for links the tools return. PUBLIC_URL wins; trailing slashes are dropped. */
export function mcpBaseUrl(env: Record<string, string | undefined> = process.env, fallback = "https://dozipay.vercel.app"): string {
  const raw = env.PUBLIC_URL?.trim() || fallback;
  return raw.replace(/\/+$/, "");
}
