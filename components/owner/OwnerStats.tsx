import type { OrderView } from "@/lib/dozi/orders";
import { appStats } from "@/lib/dozi/appStats";
import { naira, usd } from "@/lib/dozi/format";

/** Four bento tiles at the top of the owner dashboard: what needs you, money in, money out, order count. */
export function OwnerStats({ orders }: { orders: OrderView[] }) {
  const s = appStats(orders);
  const tiles = [
    { label: "need your review", value: String(s.byStatus.held ?? 0), tone: s.byStatus.held ? "bg-[#ffb020] text-ink" : "bg-paper text-ink", href: "#held" },
    { label: "USD₮ from customers", value: usd(s.usdtIn), tone: "bg-blue text-paper", href: "#orders" },
    { label: "naira to suppliers", value: naira(s.ngnOut), tone: "bg-lemon text-ink", href: "#orders" },
    { label: `orders · ${s.byStatus.settled ?? 0} settled`, value: String(s.total), tone: "bg-ink-2/70 text-paper outline outline-1 outline-paper/10", href: "#orders" },
  ];
  return (
    <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
      {tiles.map((t) => (
        <a key={t.label} href={t.href} className={`rounded-3xl p-5 transition hover:-translate-y-0.5 ${t.tone}`}>
          <p className="font-display text-3xl font-bold leading-none tracking-tight">{t.value}</p>
          <p className="mt-2 text-sm opacity-80">{t.label}</p>
        </a>
      ))}
    </div>
  );
}
