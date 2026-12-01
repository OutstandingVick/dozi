import { z } from "zod";
import { getAddress, isAddress, parseUnits, type Address } from "viem";

const decimal = z.string().regex(/^\d+(\.\d+)?$/, "must be a positive decimal string");

export const orderSchema = z.object({
  orderId: z.string().min(1).max(128),
  /** USD₮ the buyer paid for this order (decimal string). */
  usdtPaid: decimal,
  /** The product's cost sheet: what each role is owed, in naira. */
  costSheet: z.array(z.object({ role: z.string().min(1), ngn: decimal })).min(1),
  /** Who fills each role, and the naira they are to be paid. */
  payees: z
    .array(
      z.object({
        role: z.string().min(1),
        address: z.string().refine(isAddress, "not an address").transform((a) => getAddress(a) as Address),
        ngn: decimal,
      }),
    )
    .min(1),
});

export type Order = z.infer<typeof orderSchema>;

export function parseOrder(json: unknown): Order {
  return orderSchema.parse(json);
}

/** Atomic cNGN per payee (1 cNGN = 1 NGN), using on-chain decimals. */
export function payeeShares(order: Order, cngnDecimals: number) {
  return order.payees.map((p) => ({ address: p.address, role: p.role, amount: parseUnits(p.ngn, cngnDecimals) }));
}
