import { IconCircleCheck, IconCircleX } from "@tabler/icons-react";
import { Suspense } from "react";
import { Frame } from "@/components/ui/Frame";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { createPublicClient, http } from "viem";
import { celo } from "viem/chains";
import { verifyTx } from "@celo/attribution-tags";
import { V1 } from "@/lib/dozi/deployments";
import { publicReceipt } from "@/lib/dozi/publicReceipt";
import { serverDb } from "@/lib/dozi/server";

export const metadata = { title: "Dozi · Receipt", description: "Where the money for this order went, with every transaction on Celo." };

const naira = (v: string) => `₦${Number(v).toLocaleString("en-NG", { maximumFractionDigits: 2 })}`;
const short = (h: string) => `${h.slice(0, 10)}…${h.slice(-6)}`;

export default function ReceiptPage({ params }: { params: Promise<{ orderId: string }> }) {
  return (
    <Frame section="Receipt" fig="Fig. 06 · Public receipt" wide>
      <Suspense fallback={<p>Loading receipt…</p>}>
        <Receipt params={params} />
      </Suspense>
    </Frame>
  );
}

async function Receipt({ params }: { params: Promise<{ orderId: string }> }) {
  await connection();
  const { orderId } = await params;
  const client = createPublicClient({ chain: celo, transport: http(process.env.RPC_URL) });
  const r = await publicReceipt(await serverDb(), orderId, {
    v1Address: V1.address,
    rpcUrl: process.env.RPC_URL,
    attributionTag: process.env.ATTRIBUTION_TAG ?? process.env.NEXT_PUBLIC_ATTRIBUTION_TAG,
    verify: async (hash) => (await verifyTx({ client, hash }))?.codes ?? [],
  });
  if (!r) notFound();

  return (
    <article className="space-y-8">
      <header>
        <p className="dz-label">
          Dozi receipt · {r.seller} · {new Date(r.settledAt).toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short" })}
        </p>
        <h1 className="mt-1 dz-title text-3xl">{r.product}</h1>
        <p className="mt-1 font-mono text-xs dz-muted">order {r.orderId}</p>
      </header>

      <section className="grid grid-cols-3 gap-3 text-center">
        <div className="dz-card p-3">
          <p className="text-xs dz-muted">Paid by customer</p>
          <p className="dz-title text-xl">${Number(r.usdtReceived).toFixed(2)}</p>
          <p className="text-xs dz-muted">USD₮</p>
        </div>
        <div className="dz-card p-3">
          <p className="text-xs dz-muted">To suppliers</p>
          <p className="dz-title text-xl">{naira(r.totalNaira)}</p>
          <p className="text-xs dz-muted">cNGN</p>
        </div>
        <div className="dz-card p-3">
          <p className="text-xs dz-muted">Rate</p>
          <p className="dz-title text-xl">₦{Number(r.rate).toLocaleString("en-NG", { maximumFractionDigits: 2 })}</p>
          <p className="text-xs dz-muted">per $1 (Textile FX)</p>
          {r.reference && (
            <p className="mt-1 text-xs dz-muted">
              Market ₦{Number(r.reference.rate).toLocaleString("en-NG", { maximumFractionDigits: 2 })} ({r.reference.fallback ? "fallback rate" : r.reference.sources.join(" + ")}),{" "}
              {(Math.abs(r.reference.deviationBps) / 100).toFixed(2)}% {r.reference.deviationBps < 0 ? "below" : "above"}
            </p>
          )}
        </div>
      </section>

      <section>
        <h2 className="mb-2 font-bold">Suppliers</h2>
        <ul className="divide-y divide-paper/15 border border-paper/15">
          {r.makers.map((m) => (
            <li key={m.claimId} className="flex items-center justify-between gap-3 p-3">
              <span>
                {m.label}
                {m.role && <span className="dz-muted"> · {m.role}</span>}
              </span>
              <span className="text-right">
                <span className="font-bold">{naira(m.naira)}</span>
                <br />
                <span className={`text-xs ${m.claimed ? "dz-ok" : "text-lemon"}`}>{m.claimed === null ? "status unavailable" : m.claimed ? "claimed" : "waiting to be claimed"}</span>
              </span>
            </li>
          ))}
        </ul>
        <p className="mt-2 text-xs dz-muted">
          ${Number(r.usdtConverted).toFixed(4)} of the payment was converted; each share is locked on-chain in DoziClaims until that supplier claims it.
        </p>
      </section>

      <section>
        <h2 className="mb-1 font-bold">Every transaction</h2>
        <p className="mb-2 text-xs dz-muted">
          {r.allTagged ? <IconCircleCheck size={14} className="inline-block align-[-2px]" aria-hidden /> : <IconCircleX size={14} className="inline-block align-[-2px]" aria-hidden />} Every transaction Dozi sent carries its ERC-8021 attribution tag <code>{r.attributionTag}</code>, checked with <code>verifyTx</code>.
        </p>
        <ul className="divide-y divide-paper/15 border border-paper/15">
          {r.transactions.map((t) => (
            <li key={t.hash} className="flex flex-wrap items-center justify-between gap-2 p-2">
              <span className="text-sm">
                {t.label}
                {t.expectRevert && <span className="dz-muted"> (reverted by design)</span>}
                <br />
                <a className="font-mono text-xs dz-link" href={t.url} target="_blank" rel="noreferrer">
                  {short(t.hash)}
                </a>
              </span>
              <span className={`text-xs ${!t.doziSent ? "dz-muted" : t.tagged ? "dz-ok" : "dz-err"}`} title={t.codes.join(", ")}>
                {!t.doziSent ? "customer's tx" : t.tagged ? <><IconCircleCheck size={14} className="inline-block align-[-2px]" aria-hidden /> {r.attributionTag}</> : <><IconCircleX size={14} className="inline-block align-[-2px]" aria-hidden /> tag missing</>}
              </span>
            </li>
          ))}
        </ul>
      </section>

      <footer className="border-t border-paper/15 pt-4 text-xs dz-muted">
        Paid out by{" "}
        <Link className="dz-link" href="/">
          Dozi
        </Link>
        . Contract{" "}
        <a className="dz-link" href={`https://celoscan.io/address/${r.contract}`} target="_blank" rel="noreferrer">
          {short(r.contract)}
        </a>
        .
      </footer>
    </article>
  );
}
