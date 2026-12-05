"use client";

import { useState } from "react";
import { Bento, BentoGrid } from "@/components/app/Bento";
import { PageHead } from "@/components/app/PageHead";
import { RateCard } from "@/components/app/RateCard";
import { useJson } from "@/components/app/useJson";
import { naira, usd } from "@/lib/dozi/format";

type Rate = { ngnPerUsdt?: string };

export default function RatesPage() {
  const [amount, setAmount] = useState("1460");
  const ngn = Number(amount) || 0;
  const { data } = useJson<Rate>(`/api/rate?ngn=${ngn > 0 ? ngn : 1460}`, { every: 60_000 });
  const rate = Number(data?.ngnPerUsdt ?? 0);
  return (
    <>
      <PageHead kicker="Rates" title="USD₮ → naira" />
      <BentoGrid>
        <Bento tone="paper" span={3} rows={2} title="Live reference">
          <RateCard ngn={ngn > 0 ? ngn : 1460} />
        </Bento>
        <Bento tone="lemon" span={3} title="Price a payout">
          <label className="text-sm">
            Suppliers need (₦)
            <input value={amount} onChange={(e) => setAmount(e.target.value.replace(/[^\d.]/g, ""))} inputMode="decimal" className="mt-1 w-full rounded-2xl border border-ink/30 bg-transparent px-3 py-2 font-display text-2xl font-bold focus:outline-none" />
          </label>
          <p className="mt-3 text-sm">
            ≈ <span className="font-display text-2xl font-bold">{rate ? usd(ngn / rate) : "—"}</span> USD₮ at {rate ? naira(rate, 2) : "—"}
          </p>
        </Bento>
        <Bento tone="blue" span={3} title="How the guard uses it">
          <ul className="space-y-2 text-sm">
            <li>Reference = median of a public FX API and a Textile preview quote for the same size.</li>
            <li>The firm quote may be worse by at most your limit (default 1.5%).</li>
            <li>If it is, Dozi re-quotes once, then holds the order for you.</li>
            <li>Every receipt records the reference and its sources.</li>
          </ul>
        </Bento>
      </BentoGrid>
    </>
  );
}
