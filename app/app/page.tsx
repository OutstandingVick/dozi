"use client";

import { Bento, BentoGrid } from "@/components/app/Bento";
import { Empty } from "@/components/app/Empty";
import { OrderRow } from "@/components/app/OrderRow";
import { PageHead } from "@/components/app/PageHead";
import { RateCard } from "@/components/app/RateCard";
import { Stat } from "@/components/app/Stat";
import { useOrdersApi } from "@/components/app/useOrdersApi";
import { appStats } from "@/lib/dozi/appStats";
import { ago, naira, usd } from "@/lib/dozi/format";
import Link from "next/link";
import { useNow } from "@/components/app/useNow";

export default function AppHome() {
  const { orders, unavailable, loading } = useOrdersApi();
  const s = appStats(orders);
  const now = useNow();
  return (
    <>
      <PageHead kicker="Overview" title="Your shop today">
        <Link href="/app/checkout" className="dz-btn rounded-full px-5">
          + New order
        </Link>
      </PageHead>
      <BentoGrid>
        <Bento tone="lemon" span={2} title="Paid out">
          <Stat label="naira to suppliers" value={naira(s.ngnOut)} hint={`${s.byStatus.settled} settled orders`} />
        </Bento>
        <Bento tone="blue" span={2} title="Taken in">
          <Stat label="USD₮ from customers" value={usd(s.usdtIn)} hint={s.avgRate ? `avg ₦${s.avgRate.toFixed(0)} per USD₮` : undefined} />
        </Bento>
        <Bento tone="paper" span={2} rows={2} title="Market rate" action={{ href: "/app/rates", label: "Rates" }}>
          <RateCard />
        </Bento>
        <Bento span={2} title="Needs you" action={s.needsAttention ? { href: "/owner", label: "Review" } : undefined}>
          <Stat label="held or failed orders" value={String(s.needsAttention)} hint={s.needsAttention ? "approve or reject on /owner" : "all clear"} />
        </Bento>
        <Bento span={2} title="Orders">
          <Stat label="all time" value={String(s.total)} hint={`last ${ago(s.lastOrderAt, now)}`} />
        </Bento>
        <Bento span={4} title="Latest orders" action={{ href: "/app/orders", label: "All orders" }}>
          {unavailable ? (
            <Empty title="Orders aren't reachable" body="They live in the Dozi store. Run the app locally, or set the Turso store on Vercel." />
          ) : loading && !orders.length ? (
            <p className="text-sm opacity-70">Loading…</p>
          ) : orders.length ? (
            <ul className="-mx-3">{orders.slice(0, 5).map((o) => <OrderRow key={o.id} o={o} now={now} />)}</ul>
          ) : (
            <Empty title="No orders yet" body="Create an invoice and share its pay link." cta={{ href: "/app/checkout", label: "New order" }} />
          )}
        </Bento>
        <Bento tone="blue" span={2} title="How it works">
          <ol className="space-y-2 text-sm">
            <li>1 · Customer pays an exact USD₮ amount.</li>
            <li>2 · Dozi checks the note, the rate and the funds.</li>
            <li>3 · USD₮ becomes cNGN; each supplier gets a claim.</li>
            <li>4 · Anything odd is held for you.</li>
          </ol>
          <Link href="/docs/how-it-works" className="mt-auto pt-4 text-sm underline underline-offset-4">
            Read more
          </Link>
        </Bento>
      </BentoGrid>
    </>
  );
}
