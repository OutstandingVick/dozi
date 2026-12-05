"use client";

import type { Product } from "@/lib/dozi/store/products";
import { useJson } from "./useJson";

/** Products with their cost sheets, from /api/products. */
export function useProducts() {
  const { data, error, loading } = useJson<{ products?: Product[] }>("/api/products");
  return { products: data?.products ?? [], error, loading };
}
