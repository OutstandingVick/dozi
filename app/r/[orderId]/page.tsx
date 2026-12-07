import { IconArrowUpRight, IconCircleCheck, IconCircleX, IconClock, IconShieldCheck } from "@tabler/icons-react";
import { Suspense } from "react";
import { Bento, BentoGrid } from "@/components/app/Bento";
import { NavBar } from "@/components/ui/NavBar";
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
    <div className="min-h-[100svh] bg-ink pb-16 text-paper">
      <div className="pb-6">
        <NavBar />
      </div>
      <main className="mx-auto w-full max-w-6xl px-4 sm:px-6">
        <Suspense fallback={<p className="dz-label">Loading receipt…</p>}>
          <Receipt params={params} />
        </Suspense>
      </main>
    </div>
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

  const ok = <IconCircleCheck size={16} stroke={2} className="inline-block align-[-3px]" aria-hidden />;
  const no = <IconCircleX size={16} stroke={2} className="inline-block align-[-3px]" aria-hidden />;
  const rate = (v: string) => `₦${Number(v).toLocaleString("en-NG", { maximumFractionDigits: 2 })}`;
  return (
    <article>
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="dz-label">
            Receipt · {r.seller} · {new Date(r.settledAt).toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short" })}
          </p>
          <h1 className="dz-title mt-2 break-words text-3xl sm:text-5xl">{r.product}</h1>
          <p className="mt-2 font-mono text-xs opacity-60">order {r.orderId}</p>
        </div>
        <span className={`flex items-center gap-2 rounded-full px-4 py-2 text-sm font-medium ${r.allTagged ? "bg-lemon text-ink" : "bg-[#ff8f8f] text-ink"}`}>
          {r.allTagged ? ok : no} {r.allTagged ? "Settled on Celo · every tx tagged" : "Settled on Celo · tag check failed"}
        </span>
      </div>

      <BentoGrid>
        <Bento tone="blue" span={2} title="Paid by customer">
          <p className="break-all font-display text-4xl font-bold leading-none sm:text-5xl">${Number(r.usdtReceived).toFixed(2)}</p>
          <p className="mt-auto pt-3 text-sm opacity-80">USD₮ on Celo</p>
        </Bento>
        <Bento tone="lemon" span={2} title="To suppliers">
          <p className="break-all font-display text-4xl font-bold leading-none sm:text-5xl">{naira(r.totalNaira)}</p>
          <p className="mt-auto pt-3 text-sm opacity-80">cNGN, locked in DoziClaims until claimed</p>
        </Bento>
        <Bento tone="paper" span={2} title="Rate">
          <p className="break-all font-display text-4xl font-bold leading-none sm:text-5xl">{rate(r.rate)}</p>
          <p className="mt-auto pt-3 text-sm opacity-80">
            per $1 on Textile FX
            {r.reference && (
              <>
                {" "}· market {rate(r.reference.rate)}, {(Math.abs(r.reference.deviationBps) / 100).toFixed(2)}% {r.reference.deviationBps < 0 ? "below" : "above"}
              </>
            )}
          </p>
        </Bento>

        <Bento span={3} title="Suppliers">
          <ul className="space-y-2">
            {r.makers.map((m) => (
              <li key={m.claimId} className="flex items-center justify-between gap-3 rounded-2xl bg-paper/[0.06] px-4 py-3">
                <span>
                  <span className="font-medium">{m.label}</span>
                  {m.role && <span className="opacity-60"> · {m.role}</span>}
                </span>
                <span className="text-right">
                  <span className="font-display text-xl font-bold">{naira(m.naira)}</span>
                  <span className={`ml-3 inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium ${m.claimed ? "bg-[#1fbf6b] text-ink" : "bg-lemon text-ink"}`}>
                    {m.claimed ? <IconCircleCheck size={13} aria-hidden /> : <IconClock size={13} aria-hidden />}
                    {m.claimed === null ? "unknown" : m.claimed ? "claimed" : "waiting"}
                  </span>
                </span>
              </li>
            ))}
          </ul>
          <p className="mt-auto pt-4 text-sm opacity-70">
            ${Number(r.usdtConverted).toFixed(4)} of the payment was converted. Each share stays locked on-chain until that supplier claims it.
          </p>
        </Bento>

        <Bento tone="blue" span={3} title="Why you can trust it">
          <IconShieldCheck size={36} stroke={1.8} aria-hidden />
          <p className="mt-3 text-lg leading-snug">Dozi can only pay suppliers the owner allowlisted on the DoziClaims contract, and each order can pay out once.</p>
          <a href={`https://celoscan.io/address/${r.contract}`} target="_blank" rel="noreferrer" className="mt-auto pt-4 text-sm underline underline-offset-4">
            DoziClaims {short(r.contract)} on Celoscan <IconArrowUpRight size={15} className="inline-block align-[-2px]" aria-hidden />
          </a>
        </Bento>

        <Bento span={6} title="Every transaction">
          <p className="mb-3 text-sm opacity-70">
            Each one Dozi sent carries its ERC-8021 attribution tag <code className="font-mono text-lemon">{r.attributionTag}</code>, checked with <code className="font-mono">verifyTx</code>.
          </p>
          <ul className="grid gap-2 sm:grid-cols-2">
            {r.transactions.map((t) => (
              <li key={t.hash} className="flex items-center justify-between gap-3 rounded-2xl bg-paper/[0.06] px-4 py-3">
                <span className="min-w-0">
                  <span className="block truncate text-sm font-medium">
                    {t.label}
                    {t.expectRevert && <span className="opacity-60"> (reverted by design)</span>}
                  </span>
                  <a className="font-mono text-xs opacity-70 underline underline-offset-4 hover:text-lemon" href={t.url} target="_blank" rel="noreferrer">
                    {short(t.hash)}
                  </a>
                </span>
                <span className={`shrink-0 text-xs ${!t.doziSent ? "opacity-60" : t.tagged ? "text-lemon" : "text-[#ff8f8f]"}`} title={t.codes.join(", ")}>
                  {!t.doziSent ? "customer's tx" : t.tagged ? <>{ok} tagged</> : <>{no} tag missing</>}
                </span>
              </li>
            ))}
          </ul>
        </Bento>
      </BentoGrid>

      <p className="mt-6 text-center text-sm opacity-60">
        Paid out by{" "}
        <Link className="underline underline-offset-4 hover:text-lemon" href="/">
          Dozi
        </Link>
        , an AI payout agent on Celo.
      </p>
    </article>
  );
}
