"use client";

import { useCallback, useEffect, useState } from "react";
import type { OrderView } from "@/lib/dozi/orders";

const STATUS_STYLE: Record<string, string> = {
  settled: "text-green-600",
  held: "text-amber-600",
  failed: "text-red-600",
  rejected: "text-neutral-500",
  paid: "text-blue-600",
  open: "text-neutral-400",
};
const short = (h: string) => `${h.slice(0, 8)}…${h.slice(-4)}`;

export function useOrders() {
  const [orders, setOrders] = useState<OrderView[]>([]);
  const [unavailable, setUnavailable] = useState<string>();
  const load = useCallback(async () => {
    const res = await fetch("/api/orders", { cache: "no-store" }).catch(() => undefined);
    const json = res ? ((await res.json().catch(() => ({}))) as { orders?: OrderView[]; unavailable?: string }) : {};
    setOrders(json.orders ?? []);
    setUnavailable(res?.ok ? undefined : json.unavailable ?? "orders API not reachable");
  }, []);
  useEffect(() => {
    const first = setTimeout(load, 0);
    const t = setInterval(load, 5_000);
    return () => {
      clearTimeout(first);
      clearInterval(t);
    };
  }, [load]);
  return { orders, unavailable, reload: load };
}

export function OrdersList({ orders, unavailable }: { orders: OrderView[]; unavailable?: string }) {
  if (unavailable) return <p className="text-neutral-500">Orders live in the local Dozi store. Run the app locally (npm run dev) to see them.</p>;
  if (orders.length === 0) return <p className="text-neutral-500">No orders yet.</p>;
  return (
    <ul className="space-y-3">
      {orders.map((o) => (
        <li key={o.id} className="rounded border p-3">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <span className="font-bold">{o.product}</span>
            <span className={STATUS_STYLE[o.status]}>{o.status}</span>
          </div>
          <p className="text-neutral-500">
            {o.id} · {o.amountUsdt} USD₮{o.cngnTotal ? ` → ₦${o.cngnTotal}` : ""}
            {o.rate ? ` · rate ${o.rate}` : ""}
          </p>
          {o.note && <p className="mt-1">Note: “{o.note}”</p>}
          {o.payTxHash && (
            <p className="mt-1">
              Customer payment:{" "}
              <a className="underline" href={`https://celoscan.io/tx/${o.payTxHash}`} target="_blank" rel="noreferrer">
                {short(o.payTxHash)}
              </a>
            </p>
          )}
          {o.transactions.length > 0 && (
            <details className="mt-2">
              <summary className="cursor-pointer">Receipt · {o.transactions.length} transactions</summary>
              <ul className="mt-1 space-y-0.5">
                {o.transactions.map((t) => (
                  <li key={t.hash}>
                    {t.tagged === null ? "·" : t.tagged ? "✔" : "✖"} {t.label}:{" "}
                    <a className="underline" href={t.url} target="_blank" rel="noreferrer">
                      {short(t.hash)}
                    </a>
                  </li>
                ))}
              </ul>
            </details>
          )}
        </li>
      ))}
    </ul>
  );
}
