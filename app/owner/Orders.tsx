"use client";

import { useCallback, useEffect, useState } from "react";
import type { OrderView } from "@/lib/dozi/orders";
import { claimMessage, waLink } from "@/lib/dozi/claimMessage";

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
          <div className="mt-2 grid grid-cols-3 gap-2 text-center text-sm">
            <div className="rounded bg-neutral-100 p-2 dark:bg-neutral-900">
              <p className="text-xs text-neutral-500">in</p>
              <p className="font-bold">${Number(o.amountUsdt).toFixed(2)}</p>
            </div>
            <div className="rounded bg-neutral-100 p-2 dark:bg-neutral-900">
              <p className="text-xs text-neutral-500">to makers</p>
              <p className="font-bold">{o.cngnTotal ? `₦${Number(o.cngnTotal).toLocaleString("en-NG")}` : "—"}</p>
            </div>
            <div className="rounded bg-neutral-100 p-2 dark:bg-neutral-900">
              <p className="text-xs text-neutral-500">rate</p>
              <p className="font-bold">{o.rate ? `₦${Number(o.rate).toLocaleString("en-NG", { maximumFractionDigits: 2 })}` : "—"}</p>
            </div>
          </div>
          <p className="mt-1 text-xs text-neutral-500">
            {o.id} · {new Date(o.updatedAt).toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short" })}
            {o.status === "settled" && (
              <>
                {" · "}
                <a className="underline" href={`/r/${o.id}`} target="_blank" rel="noreferrer">
                  receipt
                </a>
              </>
            )}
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
          {o.claims.length > 0 && (
            <div className="mt-2">
              <p className="text-neutral-500">Claim links (send each maker theirs):</p>
              <ul className="mt-1 space-y-0.5">
                {o.claims.map((c) => (
                  <li key={c.claimId} className="flex flex-wrap items-center gap-2">
                    <a className="underline" href={c.path} target="_blank" rel="noreferrer">
                      #{c.claimId} · ₦{Number(c.amount).toLocaleString("en-NG")} · {c.label ?? short(c.payee)}
                    </a>
                    <a
                      className="rounded border px-1.5 text-xs"
                      href={waLink(claimMessage({ label: c.label, amount: c.amount, product: o.product, url: `${window.location.origin}${c.path}` }), c.phone)}
                      target="_blank"
                      rel="noreferrer"
                    >
                      WhatsApp
                    </a>
                    <button className="rounded border px-1.5 text-xs" onClick={() => navigator.clipboard.writeText(`${window.location.origin}${c.path}`)}>
                      Copy link
                    </button>
                  </li>
                ))}
              </ul>
            </div>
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

export function HeldQueue({
  orders,
  canDecide,
  decide,
}: {
  orders: OrderView[];
  canDecide: boolean;
  decide: (id: string, decision: "approve" | "reject") => Promise<void>;
}) {
  const held = orders.filter((o) => o.status === "held");
  const [busy, setBusy] = useState<string>();
  const [error, setError] = useState<string>();
  if (held.length === 0) return <p className="text-neutral-500">Nothing waiting for you.</p>;
  return (
    <ul className="space-y-3">
      {held.map((o) => (
        <li key={o.id} className="rounded border border-amber-500 p-3">
          <p className="font-bold">
            {o.product} · {o.amountUsdt} USD₮
          </p>
          {o.explanation && <p className="mt-1">{o.explanation}</p>}
          {o.note && <p className="mt-1 text-neutral-500">Customer note: “{o.note}”</p>}
          {o.reasons.length > 0 && (
            <ul className="mt-1 list-disc pl-5 text-neutral-500">
              {o.reasons.map((r) => (
                <li key={r}>{r}</li>
              ))}
            </ul>
          )}
          <p className="mt-2 text-xs text-neutral-500">Approving pays only the makers on this product&apos;s cost sheet, after every check runs again. It never pays an address from the note.</p>
          <div className="mt-2 flex gap-2">
            {(["approve", "reject"] as const).map((d) => (
              <button
                key={d}
                className="rounded border px-3 py-1 capitalize disabled:opacity-40"
                disabled={!canDecide || !!busy}
                onClick={async () => {
                  setBusy(o.id);
                  setError(undefined);
                  try {
                    await decide(o.id, d);
                  } catch (e) {
                    setError(e instanceof Error ? e.message.split("\n")[0] : String(e));
                  } finally {
                    setBusy(undefined);
                  }
                }}
              >
                {busy === o.id ? "Signing…" : d}
              </button>
            ))}
          </div>
          {!canDecide && <p className="mt-1 text-xs text-amber-600">Connect the owner wallet to decide.</p>}
          {error && <p className="mt-1 text-red-600">{error}</p>}
        </li>
      ))}
    </ul>
  );
}
