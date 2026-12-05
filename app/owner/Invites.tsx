"use client";

import { useCallback, useEffect, useState } from "react";
import type { Address, Hash } from "viem";

type Invite = { id: string; label: string; role: string; status: "pending" | "ready" | "added" | "cancelled"; address: Address | null; addedTx: string | null; phone: string | null };

const STATUS: Record<Invite["status"], string> = { pending: "waiting for supplier", ready: "joined, add as payee", added: "payee added", cancelled: "cancelled" };

export function InvitesPanel({
  canOwner,
  signAction,
  addPayee,
}: {
  canOwner: boolean;
  signAction: (action: string, payload: unknown) => Promise<{ issuedAt: number; signature: string }>;
  addPayee: (a: Address) => Promise<Hash | undefined>;
}) {
  const [invites, setInvites] = useState<Invite[]>();
  const [label, setLabel] = useState("");
  const [role, setRole] = useState("tailor");
  const [phone, setPhone] = useState("");
  const [busy, setBusy] = useState<string>();
  const [error, setError] = useState<string>();
  const [copied, setCopied] = useState<string>();

  const load = useCallback(async () => {
    const r = await fetch("/api/invites", { cache: "no-store" }).catch(() => undefined);
    setInvites(r?.ok ? ((await r.json()) as { invites: Invite[] }).invites : []);
  }, []);
  useEffect(() => {
    const t = setTimeout(load, 0);
    const i = setInterval(load, 10_000); // suppliers join from their phones
    return () => {
      clearTimeout(t);
      clearInterval(i);
    };
  }, [load]);

  async function run(key: string, fn: () => Promise<void>) {
    setBusy(key);
    setError(undefined);
    try {
      await fn();
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message.split("\n")[0] : String(e));
    } finally {
      setBusy(undefined);
    }
  }

  const link = (id: string) => `${window.location.origin}/join/${id}`;
  const share = (i: Invite) =>
    `https://wa.me/${i.phone ?? ""}?text=${encodeURIComponent(`Hi ${i.label}, tap this link to get paid as our ${i.role} for each order (Google sign-in, no app needed): ${link(i.id)}`)}`;

  return (
    <div className="space-y-3">
      <form
        className="flex flex-wrap gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          run("create", async () => {
            const { issuedAt, signature } = await signAction("createInvite", { label, role, phone });
            const res = await fetch("/api/invites", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ label, role, phone, issuedAt, signature }) });
            if (!res.ok) throw new Error(((await res.json()) as { error?: string }).error);
            setLabel("");
            setPhone("");
          });
        }}
      >
        <input className="min-w-0 flex-1 dz-input" placeholder="Supplier name, e.g. Mama Tola (tailor)" value={label} onChange={(e) => setLabel(e.target.value)} />
        <input className="w-28 dz-input" placeholder="role" value={role} onChange={(e) => setRole(e.target.value)} />
        <input className="w-44 dz-input" placeholder="WhatsApp (optional)" inputMode="tel" value={phone} onChange={(e) => setPhone(e.target.value)} />
        <button className="dz-btn-ghost px-3 py-2" disabled={!canOwner || !label.trim() || !!busy}>
          {busy === "create" ? "Signing…" : "Create invite"}
        </button>
      </form>
      {!canOwner && <p className="text-xs text-lemon">Connect the owner wallet to create invites and add payees.</p>}
      {error && <p className="dz-err">{error}</p>}
      {invites?.length === 0 && <p className="dz-muted">No invites yet.</p>}
      <ul className="space-y-2">
        {invites?.map((i) => (
          <li key={i.id} className="rounded-3xl bg-paper/[0.04] p-4 outline outline-1 outline-paper/10">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="flex items-center gap-3">
                <span className="grid h-9 w-9 place-items-center rounded-full bg-paper font-display font-bold text-ink">{i.label.trim()[0]?.toUpperCase() ?? "?"}</span>
                <span className="font-bold">
                  {i.label} <span className="font-normal dz-muted">· {i.role}</span>
                </span>
              </span>
              <span
                className={`rounded-full px-2.5 py-0.5 font-mono text-[11px] ${i.status === "added" ? "bg-lemon text-ink" : i.status === "ready" ? "bg-blue text-paper" : "border border-paper/30 text-paper/70"}`}
              >
                {STATUS[i.status]}
              </span>
            </div>
            {i.address && <p className="mt-1 break-all font-mono text-xs dz-muted">{i.address}</p>}
            <div className="mt-2 flex flex-wrap gap-2 text-sm">
              {i.status === "pending" && (
                <>
                  <a className="dz-chip" href={share(i)} target="_blank" rel="noreferrer">
                    Send on WhatsApp
                  </a>
                  <button
                    className="dz-chip"
                    onClick={() => {
                      navigator.clipboard.writeText(link(i.id));
                      setCopied(i.id);
                    }}
                  >
                    {copied === i.id ? "Copied" : "Copy link"}
                  </button>
                </>
              )}
              {i.status === "ready" && i.address && (
                <button
                  className="dz-btn px-3 py-1.5 text-sm"
                  disabled={!canOwner || !!busy}
                  onClick={() =>
                    run(i.id, async () => {
                      const hash = await addPayee(i.address!);
                      if (!hash) throw new Error("addPayee was not sent");
                      const res = await fetch(`/api/invites/${i.id}/added`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ txHash: hash }) });
                      if (!res.ok) throw new Error(((await res.json()) as { error?: string }).error);
                    })
                  }
                >
                  {busy === i.id ? "Confirm in MetaMask…" : "Add as payee"}
                </button>
              )}
              {i.addedTx && (
                <a className="dz-link" href={`https://celoscan.io/tx/${i.addedTx}`} target="_blank" rel="noreferrer">
                  addPayee tx
                </a>
              )}
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
