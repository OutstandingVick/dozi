/** The WhatsApp message a maker gets for a payout. Browser-safe. */
export function claimMessage(args: { label?: string | null; amount: string; product?: string | null; seller?: string; url: string }): string {
  const naira = `₦${Number(args.amount).toLocaleString("en-NG", { maximumFractionDigits: 2 })}`;
  const hi = args.label ? `Hi ${args.label}, ` : "Hi, ";
  const what = args.product ? ` for ${args.product}` : "";
  return `${hi}your ${naira}${what} from ${args.seller ?? "us"} is ready. Claim it here (Google sign-in, no fees): ${args.url}`;
}

export const waLink = (text: string, phone?: string | null) => `https://wa.me/${phone ?? ""}?text=${encodeURIComponent(text)}`;
