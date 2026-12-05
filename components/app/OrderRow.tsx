import Link from "next/link";
import type { OrderView } from "@/lib/dozi/orders";
import { ago, naira, usd } from "@/lib/dozi/format";
import { StatusPill } from "./StatusPill";

/** One order as a compact row linking to its detail page. */
export function OrderRow({ o, now }: { o: OrderView; now?: number }) {
  return (
    <li>
      <Link href={`/app/orders/${o.id}`} className="flex items-center gap-3 rounded-2xl px-3 py-2.5 transition hover:bg-paper/[0.06]">
        <span className="min-w-0 flex-1">
          <span className="block truncate font-semibold">{o.product}</span>
          <span className="block font-mono text-[11px] opacity-60">
            {o.id} · {ago(o.createdAt, now)}
          </span>
        </span>
        <span className="hidden text-right text-sm sm:block">
          <span className="block">{usd(o.amountUsdt)}</span>
          <span className="block opacity-60">{naira(o.cngnTotal)}</span>
        </span>
        <StatusPill status={o.status} />
      </Link>
    </li>
  );
}
