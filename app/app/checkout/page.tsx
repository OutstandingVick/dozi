"use client";

import { IconArrowUpRight, IconCircleCheck } from "@tabler/icons-react";
import Link from "next/link";
import { useState } from "react";
import { Bento, BentoGrid } from "@/components/app/Bento";
import { Empty } from "@/components/app/Empty";
import { PageHead } from "@/components/app/PageHead";
import { useProducts } from "@/components/app/useProducts";
import { naira, shortAddr, usd } from "@/lib/dozi/format";
import { waShareLink } from "@/lib/dozi/share";

type Invoice = { id: string; amountUsdt: string; payTo: string; payUrl: string };

export default function CheckoutPage() {
  const { products, loading } = useProducts();
  const [productId, setProductId] = useState("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  const [invoice, setInvoice] = useState<Invoice>();
  const [copied, setCopied] = useState(false);
  const product = products.find((p) => p.id === (productId || products[0]?.id));

  async function create() {
    if (!product) return;
    setBusy(true);
    setError(undefined);
    try {
      const res = await fetch("/api/invoices", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ productId: product.id, note }) });
      const json = await res.json();
      if (!res.ok) throw new Error(Array.isArray(json.error) ? json.error.join("; ") : json.error ?? `HTTP ${res.status}`);
      setInvoice(json);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  }

  async function copy(text: string) {
    await navigator.clipboard?.writeText(text).catch(() => undefined);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  }

  return (
    <>
      <PageHead kicker="New order" title="Create an invoice" />
      <BentoGrid>
        <Bento span={3} title="1 · What are they buying?">
          {loading && !products.length ? (
            <p className="text-sm opacity-70">Loading products…</p>
          ) : !products.length ? (
            <Empty title="No products yet" body="Add one with a cost sheet on the owner console." cta={{ href: "/owner", label: "Add a product" }} />
          ) : (
            <div className="space-y-3">
              <ul className="space-y-2">
                {products.map((p) => (
                  <li key={p.id}>
                    <button
                      onClick={() => {
                        setProductId(p.id);
                        setInvoice(undefined);
                      }}
                      className={`flex w-full items-center justify-between rounded-2xl px-4 py-3 text-left transition ${
                        product?.id === p.id ? "bg-lemon text-ink" : "bg-paper/[0.06] hover:bg-paper/10"
                      }`}
                    >
                      <span className="font-semibold">{p.name}</span>
                      <span>{usd(p.priceUsdt)}</span>
                    </button>
                  </li>
                ))}
              </ul>
              <label className="block text-sm">
                <span className="opacity-70">Customer note (optional)</span>
                <textarea value={note} onChange={(e) => setNote(e.target.value)} rows={3} maxLength={2000} className="dz-input mt-1 w-full rounded-2xl" placeholder="Size M please" />
              </label>
              <button onClick={create} disabled={busy || !product} className="dz-btn w-full rounded-full">
                {busy ? "Creating…" : "Create invoice"}
              </button>
              {error && <p className="dz-err-box rounded-2xl text-sm">{error}</p>}
            </div>
          )}
        </Bento>
        <Bento tone={invoice ? "lemon" : "ink"} span={3} title="2 · Share the pay link">
          {invoice ? (
            <div className="flex flex-1 flex-col gap-4">
              <div>
                <p className="font-display text-4xl font-bold leading-none">{invoice.amountUsdt} USD₮</p>
                <p className="mt-2 text-sm">Exact amount, on Celo, to {shortAddr(invoice.payTo)}. The extra digits identify this order.</p>
              </div>
              <p className="break-all rounded-2xl bg-ink/10 p-3 font-mono text-[12px]">{invoice.payUrl}</p>
              <div className="mt-auto flex flex-wrap gap-2">
                <button onClick={() => copy(invoice.payUrl)} className="rounded-full bg-ink px-4 py-2 text-sm font-semibold text-paper">
                  {copied ? <>Copied <IconCircleCheck size={14} className="inline-block align-[-2px]" aria-hidden /></> : "Copy link"}
                </button>
                <a href={waShareLink(`Pay ${invoice.amountUsdt} USD₮ for ${product?.name ?? "your order"}: ${invoice.payUrl}`)} target="_blank" rel="noreferrer" className="rounded-full border border-ink px-4 py-2 text-sm font-semibold">
                  WhatsApp <IconArrowUpRight size={15} className="inline-block align-[-2px]" aria-hidden />
                </a>
                <Link href={`/app/orders/${invoice.id}`} className="rounded-full border border-ink px-4 py-2 text-sm font-semibold">
                  Track order
                </Link>
              </div>
            </div>
          ) : (
            <Empty title="No invoice yet" body="Pick a product and create an invoice. You'll get a link the customer pays from any Celo wallet." />
          )}
        </Bento>
        {product && (
          <Bento tone="blue" span={6} title={`Where ${usd(product.priceUsdt)} goes`}>
            <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {product.costSheet.map((l) => (
                <li key={`${l.payeeAddress}-${l.payeeLabel}`} className="flex items-center justify-between rounded-2xl bg-paper/10 px-4 py-3">
                  <span>{l.payeeLabel}</span>
                  <span className="font-semibold">{naira(l.ngnAmount)}</span>
                </li>
              ))}
            </ul>
          </Bento>
        )}
      </BentoGrid>
    </>
  );
}
