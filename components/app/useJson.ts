"use client";

import { useCallback, useEffect, useState } from "react";

/** Fetch JSON from a Dozi API route, optionally polling. Keeps the last good data on errors. */
export function useJson<T>(url: string | null, { every }: { every?: number } = {}) {
  const [data, setData] = useState<T>();
  const [error, setError] = useState<string>();
  const [loading, setLoading] = useState(!!url);

  const load = useCallback(async () => {
    if (!url) return;
    try {
      const res = await fetch(url, { cache: "no-store" });
      const json = (await res.json().catch(() => ({}))) as T & { error?: string; unavailable?: string };
      if (!res.ok) setError(json.unavailable ?? json.error ?? `HTTP ${res.status}`);
      else setError(undefined);
      setData(json);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setLoading(false);
    }
  }, [url]);

  useEffect(() => {
    const first = setTimeout(load, 0);
    const t = every ? setInterval(load, every) : undefined;
    return () => {
      clearTimeout(first);
      if (t) clearInterval(t);
    };
  }, [load, every]);

  return { data, error, loading, reload: load };
}
