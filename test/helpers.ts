import { openDb, type Db } from "../lib/dozi/store/db";
import { createProduct } from "../lib/dozi/store/products";

export const TAILOR = "0x84aF458CD8F79503ececc815F157208503fc6436" as const;
export const RIDER = "0x5e632721C8fC55036CA1668f8E12135AF425Ab3b" as const;
export const STRANGER = "0x9f9F9f9F9f9F9F9f9f9F9F9F9F9f9f9F9f9F9f9F" as const;

export function seededDb(): { db: Db; productId: string } {
  const db = openDb(":memory:");
  const p = createProduct(db, {
    id: "ankara-two-piece",
    name: "Ankara two-piece",
    priceUsdt: "1.20",
    costSheet: [
      { payeeLabel: "tailor", payeeAddress: TAILOR, ngnAmount: "1200" },
      { payeeLabel: "rider", payeeAddress: RIDER, ngnAmount: "300" },
    ],
  });
  return { db, productId: p.id };
}
