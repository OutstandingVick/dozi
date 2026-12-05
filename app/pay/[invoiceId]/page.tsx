import { Suspense } from "react";
import { Frame } from "@/components/ui/Frame";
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

export default function PayPage({ params }: { params: Promise<{ invoiceId: string }> }) {
  return (
    <Suspense fallback={<Frame section="Pay" fig="Fig. 04 · Invoice">Loading invoice…</Frame>}>
      <Invoice params={params} />
    </Suspense>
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
  const qr = await QRCode.toDataURL(uri, { margin: 1, width: 240 });

  return (
    <Frame section="Pay" fig="Fig. 04 · Invoice">
    <div className="font-mono text-sm">
      {invoice.status === "open" && <meta httpEquiv="refresh" content="10" />}
      <p className="dz-label">Invoice {invoice.id}</p>
      <h1 className="mt-1 dz-title text-3xl">{product.name}</h1>
      {invoice.customerNote && <p className="mt-2 dz-muted">Note: {invoice.customerNote}</p>}

      <p className="mt-6 dz-card p-3">{STATUS_TEXT[invoice.status]}</p>

      {invoice.status === "open" && (
        <section className="mt-6 space-y-4">
          <div>
            <p className="dz-muted">Send exactly</p>
            <p className="dz-title text-5xl">
              {amount} <span className="text-base">USD₮</span>
            </p>
            <p className="dz-muted">on Celo. The last digits identify your order, so send the exact amount.</p>
            <CopyButton value={amount} label="Copy amount" />
          </div>
          <div>
            <p className="dz-muted">To</p>
            <p className="break-all">{to}</p>
            <CopyButton value={to} label="Copy address" />
          </div>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={qr} alt="Payment QR code" width={240} height={240} className="bg-paper p-2" />
          <p className="dz-muted">
            Token: USD₮ <span className="break-all">{ADDRESSES.usdt}</span>
          </p>
        </section>
      )}

      {invoice.payTxHash && (
        <p className="mt-6">
          Payment:{" "}
          <a className="dz-link" href={`https://celoscan.io/tx/${invoice.payTxHash}`} target="_blank" rel="noreferrer">
            {invoice.payTxHash.slice(0, 10)}…
          </a>
        </p>
      )}
    </div>
    </Frame>
  );
}
