import { Suspense } from "react";
import { IconArrowUpRight, IconCircleCheck, IconClock, IconHandStop, IconRefresh, IconX } from "@tabler/icons-react";
import { Bento, BentoGrid } from "@/components/app/Bento";
import { NavBar } from "@/components/ui/NavBar";
import { connection } from "next/server";
import { notFound } from "next/navigation";
import QRCode from "qrcode";
import { formatUnits } from "viem";
import { ADDRESSES } from "@/lib/dozi/config";
import { agentAddress, serverDb } from "@/lib/dozi/server";
import { getInvoice } from "@/lib/dozi/store/invoices";
import { getProduct } from "@/lib/dozi/store/products";
import { CopyButton } from "./CopyButton";

export const metadata = { title: "Dozi · Pay invoice" };

const STATUS_TEXT: Record<string, string> = {
  open: "Waiting for payment",
  paid: "Payment received. Paying the suppliers…",
  held: "Payment received. Order is being reviewed.",
  settled: "Paid. Suppliers have been paid.",
  rejected: "Order rejected by the seller.",
  failed: "Payment received. Payout is being retried.",
};

const STATUS: Record<string, { tone: string; Icon: typeof IconClock }> = {
  open: { tone: "bg-paper/10 text-paper", Icon: IconClock },
  paid: { tone: "bg-blue text-paper", Icon: IconRefresh },
  held: { tone: "bg-[#ffb020] text-ink", Icon: IconHandStop },
  settled: { tone: "bg-lemon text-ink", Icon: IconCircleCheck },
  rejected: { tone: "bg-[#ff8f8f] text-ink", Icon: IconX },
  failed: { tone: "bg-[#ffb020] text-ink", Icon: IconRefresh },
};

export default function PayPage({ params }: { params: Promise<{ invoiceId: string }> }) {
  return (
    <div className="min-h-[100svh] bg-ink pb-16 text-paper">
      <div className="pb-6">
        <NavBar />
      </div>
      <main className="mx-auto w-full max-w-6xl px-4 sm:px-6">
        <Suspense fallback={<p className="dz-label">Loading invoice…</p>}>
          <Invoice params={params} />
        </Suspense>
      </main>
    </div>
  );
}

async function Invoice({ params }: { params: Promise<{ invoiceId: string }> }) {
  await connection();
  const { invoiceId } = await params;
  const db = await serverDb();
  const invoice = await getInvoice(db, invoiceId);
  if (!invoice) notFound();
  const product = (await getProduct(db, invoice.productId))!;
  const to = agentAddress();
  const amount = formatUnits(invoice.amountAtomic, 6);
  // EIP-681: lets most wallets prefill a USD₮ transfer of the exact amount on Celo.
  const uri = `ethereum:${ADDRESSES.usdt}@42220/transfer?address=${to}&uint256=${invoice.amountAtomic}`;
  const qr = await QRCode.toDataURL(uri, { margin: 1, width: 440, color: { dark: "#0a1a4a", light: "#ffffff" } });

  const status = STATUS[invoice.status];
  return (
    <article>
      {invoice.status === "open" && <meta httpEquiv="refresh" content="10" />}
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="dz-label">Invoice · {invoice.id}</p>
          <h1 className="dz-title mt-2 text-3xl sm:text-5xl">{product.name}</h1>
          {invoice.customerNote && <p className="mt-2 text-sm opacity-60">Note: {invoice.customerNote}</p>}
        </div>
        <span className={`flex items-center gap-2 rounded-full px-4 py-2 text-sm font-medium ${status.tone}`}>
          <status.Icon size={16} stroke={2.2} aria-hidden /> {STATUS_TEXT[invoice.status]}
        </span>
      </div>

      {invoice.status === "open" ? (
        <BentoGrid>
          <Bento tone="lemon" span={4} title="Send exactly">
            <p className="font-display whitespace-nowrap text-[clamp(2.25rem,11vw,4.5rem)] font-bold leading-none tracking-tight">
              {amount} <span className="text-lg sm:text-2xl">USD₮</span>
            </p>
            <p className="mt-4 max-w-md text-base">On Celo. The last digits identify your order, so send the exact amount.</p>
            <div className="mt-auto pt-5">
              <CopyButton value={amount} label="Copy amount" />
            </div>
          </Bento>
          <Bento tone="paper" span={2} title="Scan to pay">
            <div className="flex flex-1 items-center justify-center">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={qr} alt="Payment QR code" width={220} height={220} className="rounded-2xl" />
            </div>
            <p className="mt-3 text-center text-sm opacity-70">Most wallets fill in the amount for you.</p>
          </Bento>
          <Bento span={3} title="To">
            <p className="break-all font-mono text-lg">{to}</p>
            <p className="mt-2 text-sm opacity-60">Dozi&apos;s wallet on Celo mainnet</p>
            <div className="mt-auto pt-5">
              <CopyButton value={to} label="Copy address" />
            </div>
          </Bento>
          <Bento tone="blue" span={3} title="Token">
            <p className="font-display text-3xl font-bold">USD₮ on Celo</p>
            <p className="mt-2 break-all font-mono text-sm opacity-80">{ADDRESSES.usdt}</p>
            <p className="mt-auto pt-5 text-sm opacity-80">This page updates by itself once your payment lands.</p>
          </Bento>
        </BentoGrid>
      ) : (
        <BentoGrid>
          <Bento tone={invoice.status === "settled" ? "lemon" : "paper"} span={4} title="Status">
            <p className="font-display text-4xl font-bold leading-tight">{STATUS_TEXT[invoice.status]}</p>
            <p className="mt-3 text-base opacity-80">{amount} USD₮ on Celo</p>
          </Bento>
          <Bento tone="blue" span={2} title="Payment">
            {invoice.payTxHash ? (
              <a className="mt-auto text-sm underline underline-offset-4" href={`https://celoscan.io/tx/${invoice.payTxHash}`} target="_blank" rel="noreferrer">
                {invoice.payTxHash.slice(0, 10)}…{invoice.payTxHash.slice(-6)} on Celoscan <IconArrowUpRight size={15} className="inline-block align-[-2px]" aria-hidden />
              </a>
            ) : (
              <p className="text-sm opacity-80">No payment yet.</p>
            )}
          </Bento>
        </BentoGrid>
      )}
    </article>
  );
}
