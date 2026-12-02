/** Seed the local store with the sample product (Phase 1 payees). Safe to re-run. */
import "dotenv/config";
import { openDb } from "../lib/dozi/store/db";
import { createProduct, getProduct } from "../lib/dozi/store/products";

const db = openDb();
const id = "ankara-two-piece";
if (getProduct(db, id)) {
  console.log(`product ${id} already exists`);
} else {
  createProduct(db, {
    id,
    name: "Ankara two-piece",
    priceUsdt: "1.20",
    costSheet: [
      { payeeLabel: "tailor", payeeAddress: "0x84aF458CD8F79503ececc815F157208503fc6436", ngnAmount: "1200" },
      { payeeLabel: "rider", payeeAddress: "0x5e632721C8fC55036CA1668f8E12135AF425Ab3b", ngnAmount: "300" },
    ],
  });
  console.log(`seeded ${id}: $1.20, tailor ₦1,200 + rider ₦300`);
}
