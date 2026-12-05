"use client";

import { IconArrowUpRight } from "@tabler/icons-react";
import { useEffect, useState } from "react";
import { createPublicClient, http, type Address } from "viem";
import { celo } from "viem/chains";
import { Bento, BentoGrid } from "@/components/app/Bento";
import { Empty } from "@/components/app/Empty";
import { PageHead } from "@/components/app/PageHead";
import { Stat } from "@/components/app/Stat";
import { useProducts } from "@/components/app/useProducts";
import { doziClaimsAbi } from "@/lib/dozi/abi/doziClaims";
import { suppliersFrom } from "@/lib/dozi/appStats";
import { activeClaims } from "@/lib/dozi/deployments";
import { naira, shortAddr } from "@/lib/dozi/format";

const client = createPublicClient({ chain: celo, transport: http() });
const CLAIMS = activeClaims().address;

export default function SuppliersPage() {
  const { products, loading } = useProducts();
  const rows = suppliersFrom(products);
  const [listed, setListed] = useState<Record<string, boolean>>({});
  const key = rows.map((r) => r.address).join(",");

  useEffect(() => {
    if (!key) return;
    let live = true;
    Promise.all(
      key.split(",").map(async (a) => [a.toLowerCase(), (await client.readContract({ address: CLAIMS, abi: doziClaimsAbi, functionName: "isPayee", args: [a as Address] }).catch(() => false)) as boolean] as const),
    ).then((e) => live && setListed(Object.fromEntries(e)));
    return () => {
      live = false;
    };
  }, [key]);

  const allowlisted = rows.filter((r) => listed[r.address.toLowerCase()]).length;

  return (
    <>
      <PageHead kicker="Suppliers" title="Who you pay" />
      <BentoGrid>
        <Bento tone="lemon" span={2} title="Suppliers">
          <Stat label="on your cost sheets" value={String(rows.length)} />
        </Bento>
        <Bento tone="blue" span={2} title="Allowlisted">
          <Stat label="can receive claims on-chain" value={`${allowlisted}/${rows.length}`} hint="checked on DoziClaims" />
        </Bento>
        <Bento span={2} title="Add someone">
          <p className="text-sm opacity-80">Invite a supplier from the owner console; they sign in with Google and get a wallet.</p>
          <a href="/owner" className="mt-auto pt-3 text-sm underline underline-offset-4">
            Send an invite <IconArrowUpRight size={15} className="inline-block align-[-2px]" aria-hidden />
          </a>
        </Bento>
        <Bento span={6} title="Everyone">
          {loading && !rows.length ? (
            <p className="text-sm opacity-70">Loading…</p>
          ) : !rows.length ? (
            <Empty title="No suppliers yet" body="Suppliers appear here once a product's cost sheet names them." />
          ) : (
            <ul className="divide-y divide-paper/10">
              {rows.map((r) => {
                const ok = listed[r.address.toLowerCase()];
                return (
                  <li key={r.address} className="flex flex-wrap items-center gap-3 py-3">
                    <span className="grid h-10 w-10 place-items-center rounded-full bg-paper text-ink font-display font-bold">{r.labels[0]?.[0]?.toUpperCase() ?? "?"}</span>
                    <span className="min-w-0 flex-1">
                      <span className="block font-semibold capitalize">{r.labels.join(" · ")}</span>
                      <a href={`https://celoscan.io/address/${r.address}`} target="_blank" rel="noreferrer" className="font-mono text-[11px] opacity-60 hover:opacity-100">
                        {shortAddr(r.address)} <IconArrowUpRight size={15} className="inline-block align-[-2px]" aria-hidden />
                      </a>
                    </span>
                    <span className="text-sm opacity-80">{r.products.join(", ")}</span>
                    <span className="w-24 text-right font-semibold">{naira(r.ngnPerRun)}</span>
                    <span className={`rounded-full px-2.5 py-0.5 font-mono text-[11px] ${ok === undefined ? "border border-paper/30" : ok ? "bg-lemon text-ink" : "bg-[#ff8f8f] text-ink"}`}>
                      {ok === undefined ? "checking" : ok ? "allowlisted" : "not listed"}
                    </span>
                  </li>
                );
              })}
            </ul>
          )}
        </Bento>
      </BentoGrid>
    </>
  );
}
