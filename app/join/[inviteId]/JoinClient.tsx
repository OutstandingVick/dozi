"use client";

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
        <button className="w-full rounded-lg bg-black px-4 py-3 text-white disabled:opacity-50 dark:bg-white dark:text-black" disabled={m.loading} onClick={m.login}>
          {m.loading ? "Opening Google…" : "Continue with Google"}
        </button>
        <p className="text-sm text-neutral-500">No app to install, no crypto needed. Google creates your payment account.</p>
        {m.error && <p className="text-red-600">{m.error}</p>}
      </div>
    );

  return (
    <div className="space-y-3">
      <p className="text-sm text-neutral-500">Signed in. Your payment account:</p>
      <p className="break-all rounded bg-neutral-100 p-2 font-mono text-sm dark:bg-neutral-900">{m.address}</p>
      <button
        className="w-full rounded-lg bg-black px-4 py-3 text-white disabled:opacity-50 dark:bg-white dark:text-black"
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
      {error && <p className="text-red-600">{error}</p>}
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

  return (
    <div className="space-y-6">
      <div>
        <p className="text-sm text-neutral-500">Dozi · payout invite</p>
        <h1 className="mt-1 text-2xl font-bold">Hi {invite.label} 👋</h1>
        <p className="mt-2">
          You&apos;re invited to get paid as the <b>{invite.role}</b>. When an order is paid, your share arrives in naira (cNGN) and you claim it with one tap.
        </p>
      </div>
      {invite.status === "cancelled" && <p className="rounded border border-red-500 p-3">This invite was cancelled.</p>}
      {(invite.status === "ready" || invite.status === "added") && (
        <div className="rounded-lg border border-green-600 p-3">
          <p className="font-bold text-green-700">{invite.status === "added" ? "You're all set." : "You're in."}</p>
          <p className="mt-1 text-sm">
            {invite.status === "added" ? "The seller has added you. You'll get a claim link when an order is paid." : "The seller will add you to their payee list, then you'll get a claim link for each order."}
          </p>
          <p className="mt-2 break-all font-mono text-xs text-neutral-500">{invite.address}</p>
        </div>
      )}
      {invite.status === "pending" && (
        <MakerShell>
          <Accept invite={invite} onDone={(address) => setInvite({ ...invite, status: "ready", address })} />
        </MakerShell>
      )}
    </div>
  );
}
