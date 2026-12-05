"use client";

import { IconArrowUpRight, IconCircleCheck, IconCircleX } from "@tabler/icons-react";
import { useCallback, useEffect, useState } from "react";
import type { OrderView } from "@/lib/dozi/orders";
import { claimMessage, waLink } from "@/lib/dozi/claimMessage";
import { StatusPill } from "@/components/app/StatusPill";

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
  if (unavailable) return <p className="dz-muted">Orders live in the local Dozi store. Run the app locally (npm run dev) to see them.</p>;
  if (orders.length === 0) return <p className="dz-muted">No orders yet.</p>;
  return (
    <ul className="space-y-3">
      {orders.map((o) => (
        <li key={o.id} className="rounded-3xl bg-paper/[0.04] p-4 outline outline-1 outline-paper/10">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <span className="font-display text-lg font-bold">{o.product}</span>
            <StatusPill status={o.status} />
          </div>
          <div className="mt-3 grid grid-cols-3 gap-2 text-sm">
            <div className="rounded-2xl bg-blue px-3 py-2.5">
              <p className="text-xs text-paper/70">in</p>
              <p className="font-display text-xl font-bold">${Number(o.amountUsdt).toFixed(2)}</p>
            </div>
            <div className="rounded-2xl bg-lemon px-3 py-2.5 text-ink">
              <p className="text-xs text-ink/60">to suppliers</p>
              <p className="font-display text-xl font-bold">{o.cngnTotal ? `₦${Number(o.cngnTotal).toLocaleString("en-NG")}` : "—"}</p>
            </div>
            <div className="rounded-2xl bg-paper/[0.06] px-3 py-2.5">
              <p className="text-xs dz-muted">rate</p>
              <p className="font-display text-xl font-bold">{o.rate ? `₦${Number(o.rate).toLocaleString("en-NG", { maximumFractionDigits: 2 })}` : "—"}</p>
            </div>
          </div>
          <p className="mt-1 text-xs dz-muted">
            {o.id} · {new Date(o.updatedAt).toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short" })}
            {o.status === "settled" && (
              <>
                {" · "}
                <a className="dz-link" href={`/r/${o.id}`} target="_blank" rel="noreferrer">
                  receipt
                </a>
              </>
            )}
          </p>
          {o.note && <p className="mt-1">Note: “{o.note}”</p>}
          {o.payTxHash && (
            <p className="mt-1">
              Customer payment:{" "}
              <a className="dz-link" href={`https://celoscan.io/tx/${o.payTxHash}`} target="_blank" rel="noreferrer">
                {short(o.payTxHash)}
              </a>
            </p>
          )}
          {o.claims.length > 0 && (
            <div className="mt-2">
              <p className="dz-muted">Claim links (send each supplier theirs):</p>
              <ul className="mt-1 space-y-0.5">
                {o.claims.map((c) => (
                  <li key={c.claimId} className="flex flex-wrap items-center gap-2">
                    <a className="dz-link" href={c.path} target="_blank" rel="noreferrer">
                      #{c.claimId} · ₦{Number(c.amount).toLocaleString("en-NG")} · {c.label ?? short(c.payee)}
                    </a>
                    <a
                      className="dz-chip px-1.5 py-0.5 text-xs"
                      href={waLink(claimMessage({ label: c.label, amount: c.amount, product: o.product, url: `${window.location.origin}${c.path}` }), c.phone)}
                      target="_blank"
                      rel="noreferrer"
                    >
                      WhatsApp
                    </a>
                    <button className="dz-chip px-1.5 py-0.5 text-xs" onClick={() => navigator.clipboard.writeText(`${window.location.origin}${c.path}`)}>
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
                    {t.tagged === null ? "·" : t.tagged ? <IconCircleCheck size={14} className="inline-block align-[-2px]" aria-hidden /> : <IconCircleX size={14} className="inline-block align-[-2px]" aria-hidden />} {t.label}:{" "}
                    <a className="dz-link" href={t.url} target="_blank" rel="noreferrer">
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
  if (held.length === 0) return <p className="opacity-70">Nothing waiting for you. Clean orders settle on their own.</p>;
  return (
    <ul className="space-y-3">
      {held.map((o) => (
        <li key={o.id} className="rounded-3xl bg-ink p-5 text-paper">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <p className="font-display text-xl font-bold">{o.product}</p>
            <span className="rounded-full bg-lemon px-3 py-0.5 font-mono text-[12px] text-ink">{o.amountUsdt} USD₮</span>
          </div>
          {o.explanation && <p className="mt-1">{o.explanation}</p>}
          {o.note && <p className="mt-1 dz-muted">Customer note: “{o.note}”</p>}
          {o.reasons.length > 0 && (
            <ul className="mt-2 space-y-1 rounded-2xl bg-[#ff8f8f]/15 p-3 pl-8 text-[#ffc2c2] [list-style:disc]">
              {o.reasons.map((r) => (
                <li key={r}>{r}</li>
              ))}
            </ul>
          )}
          <p className="mt-2 text-xs dz-muted">Approving pays only the suppliers on this product&apos;s cost sheet, after every check runs again. It never pays an address from the note.</p>
          <div className="mt-3 flex gap-2">
            {(["approve", "reject"] as const).map((d) => (
              <button
                key={d}
                className={`rounded-full px-5 py-2 text-sm font-semibold capitalize transition disabled:cursor-not-allowed disabled:opacity-40 ${d === "approve" ? "bg-lemon text-ink hover:bg-paper" : "border border-paper/40 hover:border-[#ff8f8f] hover:text-[#ff8f8f]"}`}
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
          <a
            className="mt-2 inline-block text-xs underline underline-offset-4 hover:text-lemon"
            target="_blank"
            rel="noopener noreferrer"
            href={waLink(
              [
                `Dozi held order ${o.id}: ${o.product} · ${o.amountUsdt} USD₮.`,
                o.explanation,
                ...o.reasons.map((r) => `- ${r}`),
                `Nothing is paid until the owner approves or rejects it: ${typeof window === "undefined" ? "/owner" : `${window.location.origin}/owner`}`,
              ]
                .filter(Boolean)
                .join("\n"),
            )}
          >
            Forward details on WhatsApp <IconArrowUpRight size={15} className="inline-block align-[-2px]" aria-hidden />
          </a>
          {!canDecide && <p className="mt-1 text-xs text-lemon">Connect the owner wallet to decide.</p>}
          {error && <p className="mt-1 dz-err">{error}</p>}
        </li>
      ))}
    </ul>
  );
}
