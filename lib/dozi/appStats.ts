import type { OrderView } from "./orders";

export type AppStats = {
  total: number;
  byStatus: Record<string, number>;
  usdtIn: number;
  ngnOut: number;
  avgRate: number | null;
  needsAttention: number;
  lastOrderAt: string | null;
};

const STATUSES = ["open", "paid", "settled", "held", "rejected", "failed"] as const;

/** Summarise orders for the /app overview. Pure: no I/O, safe on the client. */
export function appStats(orders: OrderView[]): AppStats {
  const byStatus: Record<string, number> = Object.fromEntries(STATUSES.map((s) => [s, 0]));
  let usdtIn = 0;
  let ngnOut = 0;
  const rates: number[] = [];
  for (const o of orders) {
    byStatus[o.status] = (byStatus[o.status] ?? 0) + 1;
    if (o.status === "settled") {
      usdtIn += Number(o.amountUsdt) || 0;
      ngnOut += Number(o.cngnTotal) || 0;
      if (o.rate && Number(o.rate) > 0) rates.push(Number(o.rate));
    }
  }
  const last = orders.map((o) => o.createdAt).sort().at(-1) ?? null;
  return {
    total: orders.length,
    byStatus,
    usdtIn,
    ngnOut,
    avgRate: rates.length ? rates.reduce((a, b) => a + b, 0) / rates.length : null,
    needsAttention: (byStatus.held ?? 0) + (byStatus.failed ?? 0),
    lastOrderAt: last,
  };
}

/** Distinct suppliers across cost sheets, with how many products each appears on and total naira per run. */
export function suppliersFrom(products: { id: string; name: string; costSheet: { payeeLabel: string; payeeAddress: string; ngnAmount: string }[] }[]) {
  const map = new Map<string, { address: string; labels: Set<string>; products: string[]; ngnPerRun: number }>();
  for (const p of products) {
    for (const l of p.costSheet) {
      const key = l.payeeAddress.toLowerCase();
      const row = map.get(key) ?? { address: l.payeeAddress, labels: new Set<string>(), products: [], ngnPerRun: 0 };
      row.labels.add(l.payeeLabel);
      if (!row.products.includes(p.name)) row.products.push(p.name);
      row.ngnPerRun += Number(l.ngnAmount) || 0;
      map.set(key, row);
    }
  }
  return [...map.values()].map((r) => ({ address: r.address, labels: [...r.labels], products: r.products, ngnPerRun: r.ngnPerRun }));
}
