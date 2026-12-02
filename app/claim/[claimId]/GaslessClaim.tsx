"use client";

import { useEffect, useState } from "react";
import { getAddress, type Address } from "viem";
import { MakerShell } from "@/components/maker/MakerShell";
import { useMaker } from "@/components/maker/useMaker";
import { claimTypedData } from "@/lib/dozi/claimTypedData";
import type { ClaimInfo } from "@/lib/dozi/claimInfo";
import { explainClaimFailure } from "@/lib/dozi/claimErrors";

const naira = (v: string) => `₦${Number(v).toLocaleString("en-NG", { maximumFractionDigits: 2 })}`;
const short = (a: string) => `${a.slice(0, 6)}…${a.slice(-4)}`;
/** Signatures are valid for 30 minutes: long enough to relay, short enough to be useless if leaked. */
const SIGNATURE_TTL_SECONDS = 30 * 60;

function ClaimAction({ info, onClaimed, onStale }: { info: ClaimInfo; onClaimed: (tx: string, tagged: boolean) => void; onStale: () => void }) {
  const m = useMaker();
  const [busy, setBusy] = useState<string>();
  const [error, setError] = useState<string>();

  if (!m.isConnected)
    return (
      <div className="space-y-2">
        <button className="w-full rounded-lg bg-black px-4 py-3 text-white disabled:opacity-50 dark:bg-white dark:text-black" disabled={m.loading} onClick={m.login}>
          {m.loading ? "Opening Google…" : "Continue with Google"}
        </button>
        <p className="text-sm text-neutral-500">Use the Google account you joined with. You don&apos;t need any crypto or fees.</p>
        {m.error && <p className="text-red-600">{m.error}</p>}
      </div>
    );

  const isPayee = !!m.address && getAddress(m.address) === getAddress(info.payee);
  if (!isPayee)
    return (
      <div className="space-y-2 rounded-lg border border-amber-500 p-3">
        <p>
          This payment is for <b>{info.payeeLabel ?? short(info.payee)}</b>, but you&apos;re signed in as {short(m.address!)}.
        </p>
        <p className="text-sm">Sign in with the Google account you used when you joined.</p>
        <button className="rounded border px-3 py-1" onClick={m.logout}>
          Switch Google account
        </button>
      </div>
    );

  return (
    <div className="space-y-2">
      <button
        className="w-full rounded-lg bg-green-700 px-4 py-3 text-lg font-bold text-white disabled:opacity-60"
        disabled={!!busy}
        onClick={async () => {
          setError(undefined);
          try {
            setBusy("Confirm in the popup…");
            const deadline = BigInt(Math.floor(Date.now() / 1000) + SIGNATURE_TTL_SECONDS);
            const signature = await m.sign(claimTypedData(info.contract, BigInt(info.claimId), info.payee as Address, deadline));
            setBusy("Sending your payment…");
            const res = await fetch(`/api/claims/${info.claimId}/relay`, {
              method: "POST",
              headers: { "content-type": "application/json" },
              body: JSON.stringify({ deadline: deadline.toString(), signature }),
            });
            const j = (await res.json().catch(() => ({}))) as { error?: string; hash?: string; status?: string; tagged?: boolean };
            if (!res.ok || !j.hash) {
              const f = explainClaimFailure(res.status, j.error);
              setError(f.message);
              if (f.refresh) onStale();
              return;
            }
            if (j.status !== "success") {
              setError(explainClaimFailure(500).message);
              return;
            }
            onClaimed(j.hash, !!j.tagged);
          } catch (e) {
            // Usually the maker closed the signing popup.
            const msg = e instanceof Error ? e.message : String(e);
            setError(/reject|denied|cancel|closed/i.test(msg) ? "You closed the approval. Tap Claim when you're ready." : explainClaimFailure(0).message);
          } finally {
            setBusy(undefined);
          }
        }}
      >
        {busy ?? `Claim ${naira(info.amount)}`}
      </button>
      {error && <p className="text-red-600">{error}</p>}
      <p className="text-center text-xs text-neutral-500">Signed in as {short(m.address!)}</p>
    </div>
  );
}

export function GaslessClaim({ claimId }: { claimId: string }) {
  const [info, setInfo] = useState<ClaimInfo | null>();
  const [done, setDone] = useState<{ tx: string; tagged: boolean }>();
  const [version, setVersion] = useState(0);

  useEffect(() => {
    fetch(`/api/claims/${encodeURIComponent(claimId)}`, { cache: "no-store" })
      .then(async (r) => (r.ok ? ((await r.json()) as ClaimInfo) : null))
      .then(setInfo)
      .catch(() => setInfo(null));
  }, [claimId, version]);

  if (info === undefined) return <p>Loading your payment…</p>;
  if (info === null) return <p>There&apos;s no payment #{claimId}. Check the link you were sent.</p>;

  return (
    <div className="space-y-6">
      <div>
        <p className="text-sm text-neutral-500">
          Payment from {info.seller}
          {info.product ? ` · ${info.product}` : ""}
        </p>
        <h1 className="mt-1 text-4xl font-bold">{naira(info.amount)}</h1>
        <p className="mt-1 text-sm text-neutral-500">
          for {info.payeeLabel ?? short(info.payee)} · in cNGN (1 cNGN = ₦1)
        </p>
      </div>

      {done || info.settled ? (
        <div className="rounded-lg border border-green-600 p-4">
          <p className="text-lg font-bold text-green-700">{done ? "Paid! The naira is in your account." : "This payment has already been claimed."}</p>
          {!done && !info.claimTx && <p className="mt-1 text-sm text-neutral-500">If you didn&apos;t claim it, the seller may have taken it back after 30 days unclaimed. Ask them.</p>}
          {(done?.tx ?? info.claimTx) && (
            <p className="mt-2 text-sm">
              <a className="underline" href={`https://celoscan.io/tx/${done?.tx ?? info.claimTx}`} target="_blank" rel="noreferrer">
                View transaction
              </a>
              {done && <> · Dozi tag {done.tagged ? "✔" : "✖"}</>}
            </p>
          )}
          {info.orderId && (
            <p className="mt-1 text-sm">
              <a className="underline" href={`/r/${info.orderId}`}>
                See the order receipt
              </a>
            </p>
          )}
        </div>
      ) : info.paused ? (
        <p className="rounded-lg border border-amber-500 p-3">Claims are paused by the seller for now. Your payment is safe; try again later.</p>
      ) : (
        <MakerShell>
          <ClaimAction info={info} onClaimed={(tx, tagged) => setDone({ tx, tagged })} onStale={() => setVersion((v) => v + 1)} />
        </MakerShell>
      )}
    </div>
  );
}
