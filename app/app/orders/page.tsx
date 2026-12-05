"use client";

import { useState } from "react";
import { Bento, BentoGrid } from "@/components/app/Bento";
import { Empty } from "@/components/app/Empty";
import { OrderRow } from "@/components/app/OrderRow";
import { PageHead } from "@/components/app/PageHead";
import { useNow } from "@/components/app/useNow";
import { useOrdersApi } from "@/components/app/useOrdersApi";

const FILTERS = ["all", "open", "paid", "settled", "held", "rejected", "failed"] as const;

export default function OrdersPage() {
  const { orders, unavailable, loading } = useOrdersApi();
  const [filter, setFilter] = useState<(typeof FILTERS)[number]>("all");
  const [q, setQ] = useState("");
  const now = useNow();
  const shown = orders.filter(
    (o) => (filter === "all" || o.status === filter) && (!q || `${o.id} ${o.product} ${o.note}`.toLowerCase().includes(q.toLowerCase())),
  );
  return (
    <>
      <PageHead kicker="Orders" title="Every order" />
      <BentoGrid>
        <Bento span={6}>
          <div className="mb-3 flex flex-wrap items-center gap-2">
            {FILTERS.map((f) => (
              <button
                key={f}
                onClick={() => setFilter(f)}
                className={`rounded-full px-3 py-1 text-sm transition ${filter === f ? "bg-lemon text-ink" : "border border-paper/20 hover:border-paper/60"}`}
              >
                {f}
                {f !== "all" && <span className="ml-1 opacity-60">{orders.filter((o) => o.status === f).length}</span>}
              </button>
            ))}
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search id, product, note" className="dz-input ml-auto rounded-full" aria-label="Search orders" />
          </div>
          {unavailable ? (
            <Empty title="Orders aren't reachable" body={unavailable} />
          ) : loading && !orders.length ? (
            <p className="text-sm opacity-70">Loading…</p>
          ) : shown.length ? (
            <ul className="-mx-3">{shown.map((o) => <OrderRow key={o.id} o={o} now={now} />)}</ul>
          ) : (
            <Empty title="Nothing here" body={orders.length ? "No orders match this filter." : "No orders yet."} cta={{ href: "/app/checkout", label: "New order" }} />
          )}
        </Bento>
      </BentoGrid>
    </>
  );
}
