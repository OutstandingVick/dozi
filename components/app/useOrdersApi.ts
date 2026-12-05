"use client";

import type { OrderView } from "@/lib/dozi/orders";
import { useJson } from "./useJson";

/** Orders from /api/orders, polled every 5 s. `unavailable` is set when the store isn't reachable. */
export function useOrdersApi() {
  const { data, error, loading, reload } = useJson<{ orders?: OrderView[]; unavailable?: string }>("/api/orders", { every: 5_000 });
  return { orders: data?.orders ?? [], unavailable: error, loading, reload };
}
