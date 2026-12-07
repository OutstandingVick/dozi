"use client";

import { IconArrowUpRight } from "@tabler/icons-react";
import { Bento, BentoGrid } from "@/components/app/Bento";
import { PageHead } from "@/components/app/PageHead";
import { Stat } from "@/components/app/Stat";
import { useJson } from "@/components/app/useJson";
import { shortAddr } from "@/lib/dozi/format";

type Health = {
  ready: boolean;
  missing: string[];
  vars: { key: string; set: boolean; required: boolean; feature: string }[];
  store: { hosted: boolean; reachable: boolean };
  claims: { address: string; version: number };
  vercel: boolean;
};

export default function StatusPage() {
  const { data: h, loading } = useJson<Health>("/api/health", { every: 30_000 });
  return (
    <>
      <PageHead kicker="Status" title="Is everything wired?" />
      {loading && !h ? (
        <p className="text-sm opacity-70">Checking…</p>
      ) : h ? (
        <BentoGrid>
          <Bento tone={h.ready ? "lemon" : "paper"} span={2} title="Deployment">
            <Stat label={h.ready ? "all required settings present" : `${h.missing.length} missing`} value={h.ready ? "Ready" : "Not ready"} hint={h.vercel ? "running on Vercel" : "running locally"} />
          </Bento>
          <Bento tone="blue" span={2} title="Store">
            <Stat label={h.store.hosted ? "Turso (hosted)" : "local SQLite file"} value={h.store.reachable ? "Reachable" : "Down"} />
          </Bento>
          <Bento span={2} title="Claims contract">
            <Stat label={`DoziClaims v${h.claims.version}`} value={shortAddr(h.claims.address)} />
            <a href={`https://celoscan.io/address/${h.claims.address}`} target="_blank" rel="noreferrer" className="mt-2 text-sm underline underline-offset-4">
              Celoscan <IconArrowUpRight size={15} className="inline-block align-[-2px]" aria-hidden />
            </a>
          </Bento>
          <Bento span={6} title="Settings (values never shown)">
            <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {h.vars.map((v) => (
                <li key={v.key} className="flex min-w-0 items-center gap-3 rounded-2xl bg-paper/[0.05] px-3 py-2">
                  <span className={`h-2.5 w-2.5 shrink-0 rounded-full ${v.set ? "bg-lemon" : v.required ? "bg-[#ff8f8f]" : "bg-paper/30"}`} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-mono text-[12px]">{v.key}</span>
                    <span className="block truncate text-[12px] opacity-60">{v.feature}</span>
                  </span>
                  <span className="font-mono text-[11px] opacity-70">{v.set ? "set" : v.required ? "missing" : "optional"}</span>
                </li>
              ))}
            </ul>
          </Bento>
        </BentoGrid>
      ) : (
        <p className="text-sm opacity-70">Health check unavailable.</p>
      )}
    </>
  );
}
