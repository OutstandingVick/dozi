import { formatUnits } from "viem";
import { parseOrder, type Order } from "./order";
import type { Invoice } from "./store/invoices";
import type { Product } from "./store/products";

/**
 * Turn a paid invoice into a Phase 1 order. The payees come only from the product's cost sheet,
 * never from the customer's note. The on-chain orderId is the invoice id, so DoziClaims'
 * double-pay guard is keyed by invoice.
 */
export function buildOrder(invoice: Invoice, product: Product, usdtDecimals = 6): Order {
  if (invoice.productId !== product.id) throw new Error(`invoice ${invoice.id} is for ${invoice.productId}, not ${product.id}`);
  return parseOrder({
    orderId: invoice.id,
    usdtPaid: formatUnits(invoice.amountAtomic, usdtDecimals),
    costSheet: product.costSheet.map((l) => ({ role: l.payeeLabel, ngn: l.ngnAmount })),
    payees: product.costSheet.map((l) => ({ role: l.payeeLabel, address: l.payeeAddress, ngn: l.ngnAmount })),
  });
}
