"use client";

import { IconArrowRight, IconArrowUpRight } from "@tabler/icons-react";
import Link from "next/link";
import { Bento, BentoGrid } from "@/components/app/Bento";
import { Empty } from "@/components/app/Empty";
import { PageHead } from "@/components/app/PageHead";
import { useProducts } from "@/components/app/useProducts";
import { naira, usd } from "@/lib/dozi/format";

export default function ProductsPage() {
  const { products, loading, error } = useProducts();
  return (
    <>
      <PageHead kicker="Products" title="What you sell">
        <Link href="/owner" className="dz-btn-ghost rounded-full">
          Edit on owner console <IconArrowUpRight size={15} className="inline-block align-[-2px]" aria-hidden />
        </Link>
      </PageHead>
      <BentoGrid>
        {loading && !products.length ? (
          <Bento span={6}>
            <p className="text-sm opacity-70">Loading…</p>
          </Bento>
        ) : !products.length ? (
          <Bento span={6}>
            <Empty title="No products yet" body={error ?? "Products and their cost sheets are added by the owner wallet."} cta={{ href: "/owner", label: "Add a product" }} />
          </Bento>
        ) : (
          products.map((p, i) => {
            const total = p.costSheet.reduce((s, l) => s + Number(l.ngnAmount), 0);
            return (
              <Bento key={p.id} tone={i % 3 === 0 ? "paper" : i % 3 === 1 ? "blue" : "ink"} span={3} title={p.id}>
                <div className="flex items-end justify-between gap-3">
                  <p className="font-display text-2xl font-bold">{p.name}</p>
                  <p className="font-display text-2xl font-bold">{usd(p.priceUsdt)}</p>
                </div>
                <ul className="mt-4 space-y-1 text-sm">
                  {p.costSheet.map((l) => (
                    <li key={`${l.payeeAddress}-${l.payeeLabel}`} className="flex justify-between">
                      <span className="opacity-80">{l.payeeLabel}</span>
                      <span>{naira(l.ngnAmount)}</span>
                    </li>
                  ))}
                </ul>
                <div className="mt-4 flex items-center justify-between border-t border-current/20 pt-3 text-sm">
                  <span className="opacity-70">suppliers per order</span>
                  <span className="font-semibold">{naira(total)}</span>
                </div>
                <Link href="/app/checkout" className="mt-4 self-start rounded-full border border-current px-4 py-1.5 text-sm font-semibold">
                  Sell this <IconArrowRight size={15} className="inline-block align-[-2px]" aria-hidden />
                </Link>
              </Bento>
            );
          })
        )}
      </BentoGrid>
    </>
  );
}
