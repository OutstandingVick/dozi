"use client";

import { useEffect, useState } from "react";
import type { Address } from "viem";

/** Lists v1 payees missing on v2; the owner adds each one with MetaMask. */
export function MigratePayees({ canSend, add, refreshKey }: { canSend: boolean; add: (a: Address) => Promise<void>; refreshKey: number }) {
  const [missing, setMissing] = useState<Address[]>();
  useEffect(() => {
    fetch("/api/payee-migration", { cache: "no-store" })
      .then((r) => r.json())
      .then((j: { missing?: Address[] }) => setMissing(j.missing ?? []))
      .catch(() => setMissing([]));
  }, [refreshKey]);
  if (!missing?.length) return null;
  return (
    <section className="mt-6 rounded border border-amber-500 p-3">
      <p className="font-bold">Migrate payees from v1</p>
      <p className="text-neutral-500">These makers are on the v1 allowlist but not yet on v2. Add each one (one MetaMask confirmation each).</p>
      <ul className="mt-2 space-y-1">
        {missing.map((a) => (
          <li key={a} className="flex flex-wrap items-center gap-2">
            <span className="break-all">{a}</span>
            <button className="rounded border px-2 py-0.5 disabled:opacity-40" disabled={!canSend} onClick={() => add(a)}>
              Add to v2
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
