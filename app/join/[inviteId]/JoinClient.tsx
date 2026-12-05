"use client";

import { IconArrowRight } from "@tabler/icons-react";
import { useEffect, useState } from "react";
import { MakerShell } from "@/components/maker/MakerShell";
import { useMaker } from "@/components/maker/useMaker";
import { joinTypedData } from "@/lib/dozi/joinTypedData";

type Invite = { id: string; label: string; role: string; status: "pending" | "ready" | "added" | "cancelled"; address: string | null };

function Accept({ invite, onDone }: { invite: Invite; onDone: (address: string) => void }) {
  const m = useMaker();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();

  if (!m.isConnected)
    return (
      <div className="space-y-3">
        <button className="dz-btn w-full py-3" disabled={m.loading} onClick={m.login}>
          {m.loading ? "Opening Google…" : "Continue with Google"}
        </button>
        <p className="text-sm dz-muted">No app to install, no crypto needed. Google creates your payment account.</p>
        {m.error && <p className="dz-err">{m.error}</p>}
      </div>
    );

  return (
    <div className="space-y-3">
      <p className="text-sm dz-muted">Signed in. Your payment account:</p>
      <p className="dz-mono">{m.address}</p>
      <button
        className="dz-btn w-full py-3"
        disabled={busy}
        onClick={async () => {
          setBusy(true);
          setError(undefined);
          try {
            const signature = await m.sign(joinTypedData(invite.id, invite.label));
            const res = await fetch(`/api/invites/${invite.id}/accept`, {
              method: "POST",
              headers: { "content-type": "application/json" },
              body: JSON.stringify({ address: m.address, signature }),
            });
            const j = (await res.json()) as { error?: string; address?: string };
            if (!res.ok) throw new Error(j.error ?? `HTTP ${res.status}`);
            onDone(j.address!);
          } catch (e) {
            setError(e instanceof Error ? e.message.split("\n")[0] : String(e));
          } finally {
            setBusy(false);
          }
        }}
      >
        {busy ? "Confirming…" : "Use this account for payments"}
      </button>
      {error && <p className="dz-err">{error}</p>}
      <button className="text-sm underline" onClick={m.logout}>
        Use a different Google account
      </button>
    </div>
  );
}

export function JoinClient({ inviteId }: { inviteId: string }) {
  const [invite, setInvite] = useState<Invite | null>();

  useEffect(() => {
    fetch(`/api/invites/${encodeURIComponent(inviteId)}`, { cache: "no-store" })
      .then(async (r) => (r.ok ? ((await r.json()) as Invite) : null))
      .then(setInvite)
      .catch(() => setInvite(null));
  }, [inviteId]);

  if (invite === undefined) return <p>Loading…</p>;
  if (invite === null) return <p>This invite link isn&apos;t valid. Ask the seller for a new one.</p>;

  const joined = invite.status === "ready" || invite.status === "added";
  const steps = [
    { label: "Invite sent", who: "Seller", done: true },
    { label: "Joined with Google", who: invite.label, done: joined },
    { label: "Added as payee", who: "On-chain", done: invite.status === "added" },
    { label: "First payout", who: "Dozi", done: false },
  ];
  const current = steps.findIndex((s) => !s.done);
  const headline = invite.status === "added" ? "You're all set." : invite.status === "ready" ? "You're in." : invite.status === "cancelled" ? "Invite cancelled." : "Get paid in naira.";

  return (
    <div className="space-y-3">
      {/* Ticker */}
      <div className="relative -mx-4 overflow-hidden border-y border-paper/15 bg-lemon py-1.5 font-mono text-[11px] text-ink sm:mx-0" aria-hidden>
        <div className="flex w-max motion-safe:animate-[ticker_22s_linear_infinite]">
          {Array.from({ length: 2 }).map((_, k) => (
            <span key={k} className="flex shrink-0 gap-6 pr-6">
              {["USD₮ in → naira out", "1 tap to claim", "₦0 gas for suppliers", "Paid on Celo", "Only to people the seller chose", "No app to install"].map((t) => (
                <span key={t} className="flex items-center gap-6">
                  {t} <span>■</span>
                </span>
              ))}
            </span>
          ))}
        </div>
      </div>

      <div className="grid gap-3 md:grid-cols-12">
        {/* Hero tile */}
        <section className="relative overflow-hidden border border-paper/15 bg-ink-2/60 p-6 md:col-span-7 md:p-8">
          <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(rgba(255,255,255,0.09)_1px,transparent_1px)] [background-size:14px_14px]" />
          <span aria-hidden className="pointer-events-none absolute -bottom-16 -right-6 font-display text-[16rem] font-bold leading-none text-transparent [-webkit-text-stroke:1px_rgba(255,244,79,0.25)]">
            ₦
          </span>
          <div className="relative">
            <p className="dz-label">Payout invite · {invite.role}</p>
            <h1 className="mt-6 font-display text-[clamp(2.75rem,8vw,4.75rem)] font-bold leading-[0.92] tracking-tight">
              Hi {invite.label}.
              <br />
              <span className="text-lemon">{headline}</span>
            </h1>
            <p className="mt-6 max-w-sm text-paper/80">
              {invite.status === "added"
                ? "The seller has added you. When an order is paid, you'll get a claim link and your naira arrives in one tap."
                : invite.status === "ready"
                  ? "The seller adds you to their payee list next. Then you'll get a claim link for each order."
                  : invite.status === "cancelled"
                    ? "This link no longer works. Ask the seller for a new one."
                    : <>You&apos;re invited to get paid as the <b className="text-paper">{invite.role}</b>. When an order is paid, your share arrives in naira (cNGN) and you claim it with one tap.</>}
            </p>
            {invite.status === "pending" && (
              <div className="mt-8 max-w-sm">
                <MakerShell>
                  <Accept invite={invite} onDone={(address) => setInvite({ ...invite, status: "ready", address })} />
                </MakerShell>
              </div>
            )}
          </div>
        </section>

        {/* Card tile */}
        <section className="relative flex items-center border border-paper/15 bg-blue p-4 md:col-span-5">
          <PayeeCard name={invite.label} role={invite.role} address={invite.address} status={invite.status} />
        </section>

        {/* Ledger tile */}
        <section className="border border-paper/15 p-5 md:col-span-7">
          <div className="flex items-center justify-between">
            <p className="dz-label">Ledger</p>
            <p className="font-mono text-[11px] text-paper/50">
              {steps.filter((x) => x.done).length}/{steps.length} done
            </p>
          </div>
          <table className="mt-4 w-full font-mono text-[12px]">
            <thead>
              <tr className="text-left text-paper/40">
                <th className="pb-2 font-normal">#</th>
                <th className="pb-2 font-normal">Step</th>
                <th className="hidden pb-2 font-normal sm:table-cell">By</th>
                <th className="pb-2 text-right font-normal">Status</th>
              </tr>
            </thead>
            <tbody>
              {steps.map((x, i) => (
                <tr key={x.label} className={`border-t border-dashed border-paper/15 ${i === current ? "text-lemon" : x.done ? "text-paper" : "text-paper/40"}`}>
                  <td className="py-3 pr-3">0{i + 1}</td>
                  <td className="py-3 pr-3">{x.label}</td>
                  <td className="hidden py-3 pr-3 sm:table-cell">{x.who}</td>
                  <td className="py-3 text-right">{x.done ? "■ done" : i === current ? "◻ next" : "— later"}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {invite.address && (
            <p className="mt-4 break-all border-t border-paper/15 pt-3 font-mono text-[11px] text-paper/50">
              Account <span className="text-paper/80">{invite.address}</span>
            </p>
          )}
        </section>

        {/* Stat tiles */}
        <div className="grid grid-cols-2 gap-3 md:col-span-5">
          {[
            ["Paid in", "cNGN", "1 cNGN = ₦1"],
            ["You pay", "₦0", "gas is on Dozi"],
            ["To claim", "1 tap", "Google sign-in"],
          ].map(([k, v, sub]) => (
            <div key={k} className="border border-paper/15 p-4">
              <p className="font-mono text-[11px] text-paper/50">{k}</p>
              <p className="mt-3 font-display text-3xl font-bold">{v}</p>
              <p className="mt-1 font-mono text-[11px] text-paper/50">{sub}</p>
            </div>
          ))}
          <div className="flex flex-col justify-between bg-lemon p-4 text-ink">
            <p className="font-mono text-[11px]">Next</p>
            <p className="mt-3 font-display text-lg font-bold leading-tight">
              {invite.status === "added" ? "Watch WhatsApp for your claim link" : invite.status === "ready" ? "Wait for the seller to add you" : "Sign in with Google"}{" "}
              <IconArrowRight size={18} stroke={2.2} aria-hidden />
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

/** "Fig. 02": the supplier's payee card, tilted on a blueprint grid like the landing page's claim card. */
function PayeeCard({ name, role, address, status }: { name: string; role: string; address: string | null; status: Invite["status"] }) {
  const badge = status === "added" ? "Payee added" : status === "ready" ? "Joined" : status === "cancelled" ? "Cancelled" : "Invited";
  return (
    <figure className="relative mx-auto aspect-[5/4] w-full max-w-[380px] font-mono text-[11px] text-paper/70">
      <div className="absolute inset-[4%] rounded-full border border-dashed border-paper/15" />
      <div className="absolute left-1/2 top-0 h-full w-px bg-paper/10" />
      <div className="absolute left-0 top-1/2 h-px w-full bg-paper/10" />
      <figcaption className="absolute right-0 top-0 flex items-center gap-2">
        <span className="h-1.5 w-1.5 bg-lemon" /> Fig. 02 · Payee card
      </figcaption>
      <div className="absolute inset-0 flex items-center justify-center motion-safe:animate-[float_6s_ease-in-out_infinite]">
        <div className="[perspective:900px]">
          <div className="relative w-[240px] [transform:rotateX(48deg)_rotateZ(-24deg)] [transform-style:preserve-3d]">
            <div className="absolute inset-0 translate-y-[10px] rounded-[20px] bg-[#c9bd1c]" />
            <div className="absolute inset-0 translate-y-[5px] rounded-[20px] bg-[#e6da2e]" />
            <div className="relative rounded-[20px] bg-lemon p-5 text-ink shadow-[0_40px_60px_-20px_rgba(0,0,0,0.6)]">
              <div className="flex items-center justify-between">
                <span className="rounded-md bg-ink px-2 py-0.5 font-display text-[13px] font-bold text-lemon">dozi</span>
                <span className={`px-1.5 py-0.5 font-mono text-[10px] ${status === "added" ? "bg-blue text-paper" : "bg-ink/10"}`}>{badge}</span>
              </div>
              <p className="mt-5 font-mono text-[10px] uppercase tracking-widest text-ink/60">{role}</p>
              <p className="truncate font-display text-3xl font-bold leading-none">{name}</p>
              <p className="mt-4 font-mono text-[10px] text-ink/70">{address ? `${address.slice(0, 10)}…${address.slice(-6)}` : "not joined yet"}</p>
            </div>
          </div>
        </div>
      </div>
    </figure>
  );
}

