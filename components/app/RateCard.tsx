"use client";

import { useJson } from "./useJson";

type Rate = { ngnPerUsdt: string; sources: { name: string; rate: string }[]; fallback: boolean; at?: number };

/** Live USD₮→NGN reference (median of FX API and a Textile preview), refreshed every minute. */
export function RateCard({ ngn = 1460 }: { ngn?: number }) {
  const { data, error, loading } = useJson<Rate>(`/api/rate?ngn=${ngn}`, { every: 60_000 });
  if (loading && !data) return <p className="text-sm opacity-70">Fetching the market rate…</p>;
  if (error || !data?.ngnPerUsdt) return <p className="text-sm opacity-70">Rate unavailable right now.</p>;
  return (
    <div className="flex flex-1 flex-col justify-between gap-4">
      <div>
        <p className="font-display text-3xl font-bold leading-none tracking-tight xl:text-4xl">₦{Number(data.ngnPerUsdt).toLocaleString("en-NG", { maximumFractionDigits: 2 })}</p>
        <p className="mt-2 text-sm opacity-80">per 1 USD₮ {data.fallback ? "· fallback" : "· live median"}</p>
      </div>
      <ul className="space-y-1 font-mono text-[11px] opacity-75">
        {data.sources.map((s) => (
          <li key={s.name} className="flex justify-between gap-3">
            <span>{s.name}</span>
            <span>{Number(s.rate).toFixed(2)}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
