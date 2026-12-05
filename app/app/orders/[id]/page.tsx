"use client";

import { IconCircleCheck, IconCircleX } from "@tabler/icons-react";
import Link from "next/link";
import { use } from "react";
import { Bento, BentoGrid } from "@/components/app/Bento";
import { Empty } from "@/components/app/Empty";
import { PageHead } from "@/components/app/PageHead";
import { Stat } from "@/components/app/Stat";
import { StatusPill } from "@/components/app/StatusPill";
import { useNow } from "@/components/app/useNow";
import { useOrdersApi } from "@/components/app/useOrdersApi";
import { ago, naira, shortAddr, usd } from "@/lib/dozi/format";

export default function OrderDetail({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const { orders, unavailable, loading } = useOrdersApi();
  const o = orders.find((x) => x.id === id);
  const now = useNow();

  if (!o)
    return (
      <>
        <PageHead kicker="Order" title={id} />
        <Bento span={6}>{loading ? <p className="text-sm opacity-70">Loading…</p> : <Empty title="Order not found" body={unavailable} cta={{ href: "/app/orders", label: "Back to orders" }} />}</Bento>
      </>
    );

  return (
    <>
      <PageHead kicker={`Order · ${o.id}`} title={o.product}>
        <div className="flex items-center gap-2">
          <StatusPill status={o.status} />
          {o.status === "open" && (
            <Link href={`/pay/${o.id}`} className="dz-btn rounded-full">
              Pay link
            </Link>
          )}
          {o.status === "settled" && (
            <Link href={`/r/${o.id}`} className="dz-btn rounded-full">
              Receipt
            </Link>
          )}
        </div>
      </PageHead>
      <BentoGrid>
        <Bento tone="blue" span={2} title="Customer paid">
          <Stat label="USD₮" value={usd(o.amountUsdt)} hint={o.payer ? `from ${shortAddr(o.payer)}` : "not paid yet"} />
        </Bento>
        <Bento tone="lemon" span={2} title="Suppliers get">
          <Stat label="cNGN (₦1 each)" value={naira(o.cngnTotal)} />
        </Bento>
        <Bento span={2} title="Rate">
          <Stat label="₦ per USD₮" value={o.rate ? naira(o.rate, 2) : "—"} hint={`updated ${ago(o.updatedAt, now)}`} />
        </Bento>
        {o.status === "held" && (
          <Bento tone="paper" span={6} title="Held for your approval" action={{ href: "/owner", label: "Approve or reject" }}>
            <ul className="list-disc space-y-1 pl-5 text-sm">{o.reasons.map((r) => <li key={r}>{r}</li>)}</ul>
            {o.explanation && <p className="mt-3 text-sm opacity-80">{o.explanation}</p>}
          </Bento>
        )}
        <Bento span={3} title="Customer note">
          <p className="text-sm">{o.note || <span className="opacity-60">No note.</span>}</p>
        </Bento>
        <Bento span={3} title="Supplier claims">
          {o.claims.length ? (
            <ul className="space-y-2 text-sm">
              {o.claims.map((c) => (
                <li key={c.claimId} className="flex items-center justify-between gap-2">
                  <span>{c.label ?? shortAddr(c.payee)}</span>
                  <span className="opacity-70">{naira(c.amount)}</span>
                  <Link href={c.path} className="underline underline-offset-4">
                    claim
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm opacity-60">Claims appear once the order settles.</p>
          )}
        </Bento>
        <Bento span={3} title="Transactions">
          {o.transactions.length || o.payTxHash ? (
            <ul className="space-y-2 font-mono text-[12px]">
              {o.payTxHash && (
                <li>
                  <a className="underline underline-offset-4" href={`https://celoscan.io/tx/${o.payTxHash}`} target="_blank" rel="noreferrer">
                    payment · {shortAddr(o.payTxHash)}
                  </a>
                </li>
              )}
              {o.transactions.map((t) => (
                <li key={t.hash}>
                  <a className="underline underline-offset-4" href={t.url} target="_blank" rel="noreferrer">
                    {t.label} · {shortAddr(t.hash)}
                  </a>
                  {t.tagged != null && <span className="ml-2 opacity-70">tag {t.tagged ? <IconCircleCheck size={14} className="inline-block align-[-2px]" aria-hidden /> : <IconCircleX size={14} className="inline-block align-[-2px]" aria-hidden />}</span>}
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm opacity-60">No transactions yet.</p>
          )}
        </Bento>
        <Bento span={3} title="Timeline">
          <ol className="max-h-72 space-y-2 overflow-auto text-sm">
            {o.timeline.map((e, i) => (
              <li key={i} className="border-l-2 border-lemon/60 pl-3">
                <span className="font-mono text-[11px] opacity-60">{e.kind} · {ago(e.at, now)}</span>
                <span className="block">{e.reason}</span>
              </li>
            ))}
          </ol>
        </Bento>
      </BentoGrid>
    </>
  );
}
