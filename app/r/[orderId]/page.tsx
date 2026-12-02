import { Suspense } from "react";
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
    <main className="mx-auto w-full max-w-2xl px-4 py-10 text-[15px]">
      <Suspense fallback={<p>Loading receipt…</p>}>
        <Receipt params={params} />
      </Suspense>
    </main>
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
        <p className="text-sm text-neutral-500">
          Dozi receipt · {r.seller} · {new Date(r.settledAt).toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short" })}
        </p>
        <h1 className="mt-1 text-2xl font-bold">{r.product}</h1>
        <p className="mt-1 font-mono text-xs text-neutral-500">order {r.orderId}</p>
      </header>

      <section className="grid grid-cols-3 gap-3 text-center">
        <div className="rounded-lg border p-3">
          <p className="text-xs text-neutral-500">Paid by customer</p>
          <p className="text-lg font-bold">${Number(r.usdtReceived).toFixed(2)}</p>
          <p className="text-xs text-neutral-500">USD₮</p>
        </div>
        <div className="rounded-lg border p-3">
          <p className="text-xs text-neutral-500">To makers</p>
          <p className="text-lg font-bold">{naira(r.totalNaira)}</p>
          <p className="text-xs text-neutral-500">cNGN</p>
        </div>
        <div className="rounded-lg border p-3">
          <p className="text-xs text-neutral-500">Rate</p>
          <p className="text-lg font-bold">₦{Number(r.rate).toLocaleString("en-NG", { maximumFractionDigits: 2 })}</p>
          <p className="text-xs text-neutral-500">per $1 (Textile FX)</p>
        </div>
      </section>

      <section>
        <h2 className="mb-2 font-bold">Makers</h2>
        <ul className="divide-y rounded-lg border">
          {r.makers.map((m) => (
            <li key={m.claimId} className="flex items-center justify-between gap-3 p-3">
              <span>
                {m.label}
                {m.role && <span className="text-neutral-500"> · {m.role}</span>}
              </span>
              <span className="text-right">
                <span className="font-bold">{naira(m.naira)}</span>
                <br />
                <span className={`text-xs ${m.claimed ? "text-green-600" : "text-amber-600"}`}>{m.claimed === null ? "status unavailable" : m.claimed ? "claimed" : "waiting to be claimed"}</span>
              </span>
            </li>
          ))}
        </ul>
        <p className="mt-2 text-xs text-neutral-500">
          ${Number(r.usdtConverted).toFixed(4)} of the payment was converted; each share is locked on-chain in DoziClaims until that maker claims it.
        </p>
      </section>

      <section>
        <h2 className="mb-1 font-bold">Every transaction</h2>
        <p className="mb-2 text-xs text-neutral-500">
          {r.allTagged ? "✔ " : "✖ "}Every transaction Dozi sent carries its ERC-8021 attribution tag <code>{r.attributionTag}</code>, checked with <code>verifyTx</code>.
        </p>
        <ul className="divide-y rounded-lg border">
          {r.transactions.map((t) => (
            <li key={t.hash} className="flex flex-wrap items-center justify-between gap-2 p-2">
              <span className="text-sm">
                {t.label}
                {t.expectRevert && <span className="text-neutral-500"> (reverted by design)</span>}
                <br />
                <a className="font-mono text-xs underline" href={t.url} target="_blank" rel="noreferrer">
                  {short(t.hash)}
                </a>
              </span>
              <span className={`text-xs ${!t.doziSent ? "text-neutral-500" : t.tagged ? "text-green-600" : "text-red-600"}`} title={t.codes.join(", ")}>
                {!t.doziSent ? "customer's tx" : t.tagged ? `✔ ${r.attributionTag}` : "✖ tag missing"}
              </span>
            </li>
          ))}
        </ul>
      </section>

      <footer className="border-t pt-4 text-xs text-neutral-500">
        Paid out by{" "}
        <Link className="underline" href="/">
          Dozi
        </Link>
        . Contract{" "}
        <a className="underline" href={`https://celoscan.io/address/${r.contract}`} target="_blank" rel="noreferrer">
          {short(r.contract)}
        </a>
        .
      </footer>
    </article>
  );
}
