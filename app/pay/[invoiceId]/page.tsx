import { Suspense } from "react";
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
  paid: "Payment received. Paying the makers…",
  held: "Payment received. Order is being reviewed.",
  settled: "Paid. Makers have been paid.",
  rejected: "Order rejected by the seller.",
  failed: "Payment received. Payout is being retried.",
};

export default function PayPage({ params }: { params: Promise<{ invoiceId: string }> }) {
  return (
    <Suspense fallback={<main className="mx-auto w-full max-w-md px-4 py-10 font-mono text-sm">Loading invoice…</main>}>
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
    <main className="mx-auto w-full max-w-md px-4 py-10 font-mono text-sm">
      {invoice.status === "open" && <meta httpEquiv="refresh" content="10" />}
      <p className="text-neutral-500">Dozi invoice {invoice.id}</p>
      <h1 className="mt-1 text-2xl font-bold">{product.name}</h1>
      {invoice.customerNote && <p className="mt-2 text-neutral-500">Note: {invoice.customerNote}</p>}

      <p className="mt-6 rounded border p-3">{STATUS_TEXT[invoice.status]}</p>

      {invoice.status === "open" && (
        <section className="mt-6 space-y-4">
          <div>
            <p className="text-neutral-500">Send exactly</p>
            <p className="text-3xl font-bold">
              {amount} <span className="text-base">USD₮</span>
            </p>
            <p className="text-neutral-500">on Celo. The last digits identify your order, so send the exact amount.</p>
            <CopyButton value={amount} label="Copy amount" />
          </div>
          <div>
            <p className="text-neutral-500">To</p>
            <p className="break-all">{to}</p>
            <CopyButton value={to} label="Copy address" />
          </div>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={qr} alt="Payment QR code" width={240} height={240} className="rounded border bg-white p-2" />
          <p className="text-neutral-500">
            Token: USD₮ <span className="break-all">{ADDRESSES.usdt}</span>
          </p>
        </section>
      )}

      {invoice.payTxHash && (
        <p className="mt-6">
          Payment:{" "}
          <a className="underline" href={`https://celoscan.io/tx/${invoice.payTxHash}`} target="_blank" rel="noreferrer">
            {invoice.payTxHash.slice(0, 10)}…
          </a>
        </p>
      )}
    </main>
  );
}
