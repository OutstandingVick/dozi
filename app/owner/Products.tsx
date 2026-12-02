"use client";

import { useCallback, useEffect, useState } from "react";
import type { Address } from "viem";

type Line = { payeeLabel: string; payeeAddress: Address | ""; ngnAmount: string };
type Product = { id: string; name: string; priceUsdt: string; costSheet: Line[] };
type Maker = { label: string; role: string; address: Address; status: string };

const blank = (): { id?: string; name: string; priceUsdt: string; costSheet: Line[] } => ({ name: "", priceUsdt: "", costSheet: [{ payeeLabel: "", payeeAddress: "", ngnAmount: "" }] });

export function ProductsPanel({ canOwner, signAction }: { canOwner: boolean; signAction: (action: string, payload: unknown) => Promise<{ issuedAt: number; signature: string }> }) {
  const [products, setProducts] = useState<Product[]>();
  const [makers, setMakers] = useState<Maker[]>([]);
  const [draft, setDraft] = useState<ReturnType<typeof blank>>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();

  const load = useCallback(async () => {
    const [p, i] = await Promise.all([
      fetch("/api/products", { cache: "no-store" }).then((r) => (r.ok ? r.json() : { products: [] })),
      fetch("/api/invites", { cache: "no-store" }).then((r) => (r.ok ? r.json() : { invites: [] })),
    ]).catch(() => [{ products: [] }, { invites: [] }]);
    setProducts((p as { products: Product[] }).products);
    setMakers(((i as { invites: Maker[] }).invites ?? []).filter((m) => m.address && (m.status === "added" || m.status === "ready")));
  }, []);
  useEffect(() => {
    const t = setTimeout(load, 0);
    return () => clearTimeout(t);
  }, [load]);

  const total = (d: ReturnType<typeof blank>) => d.costSheet.reduce((s, l) => s + (Number(l.ngnAmount) || 0), 0);
  const setLine = (i: number, patch: Partial<Line>) => setDraft((d) => d && { ...d, costSheet: d.costSheet.map((l, j) => (j === i ? { ...l, ...patch } : l)) });

  async function save() {
    if (!draft) return;
    setBusy(true);
    setError(undefined);
    try {
      const product = { ...(draft.id ? { id: draft.id } : {}), name: draft.name.trim(), priceUsdt: draft.priceUsdt.trim(), costSheet: draft.costSheet };
      const { issuedAt, signature } = await signAction("saveProduct", product);
      const res = await fetch("/api/products", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ product, issuedAt, signature }) });
      if (!res.ok) throw new Error(((await res.json()) as { error?: string }).error);
      setDraft(undefined);
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message.split("\n")[0] : String(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-3">
      {products?.length === 0 && !draft && <p className="text-neutral-500">No products yet.</p>}
      <ul className="space-y-2">
        {products?.map((p) => (
          <li key={p.id} className="rounded-lg border p-3">
            <div className="flex items-baseline justify-between gap-2">
              <span className="font-bold">{p.name}</span>
              <span>${p.priceUsdt}</span>
            </div>
            <p className="text-sm text-neutral-500">{p.costSheet.map((l) => `${l.payeeLabel} ₦${Number(l.ngnAmount).toLocaleString("en-NG")}`).join(" · ")}</p>
            <button className="mt-1 text-sm underline" onClick={() => setDraft({ id: p.id, name: p.name, priceUsdt: p.priceUsdt, costSheet: p.costSheet.map((l) => ({ ...l })) })}>
              Edit
            </button>
          </li>
        ))}
      </ul>

      {!draft ? (
        <button className="rounded-lg border px-3 py-2" onClick={() => setDraft(blank())}>
          + Add product
        </button>
      ) : (
        <div className="space-y-2 rounded-lg border p-3">
          <p className="font-bold">{draft.id ? "Edit product" : "New product"}</p>
          <div className="flex flex-wrap gap-2">
            <input className="min-w-0 flex-1 rounded-lg border bg-transparent px-3 py-2" placeholder="Name, e.g. Ankara two-piece" value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} />
            <input className="w-28 rounded-lg border bg-transparent px-3 py-2" placeholder="Price $" inputMode="decimal" value={draft.priceUsdt} onChange={(e) => setDraft({ ...draft, priceUsdt: e.target.value })} />
          </div>
          <p className="text-sm text-neutral-500">Cost sheet: who gets paid, in naira, for each sale.</p>
          {draft.costSheet.map((l, i) => (
            <div key={i} className="flex flex-wrap gap-2">
              <select
                className="min-w-0 flex-1 rounded-lg border bg-transparent px-2 py-2"
                value={l.payeeAddress}
                onChange={(e) => {
                  const m = makers.find((x) => x.address === e.target.value);
                  setLine(i, { payeeAddress: (e.target.value as Address) || "", payeeLabel: m ? `${m.label} (${m.role})` : l.payeeLabel });
                }}
              >
                <option value="">Choose maker…</option>
                {makers.map((m) => (
                  <option key={m.address} value={m.address}>
                    {m.label} · {m.role}
                    {m.status === "ready" ? " (not added as payee yet)" : ""}
                  </option>
                ))}
                {l.payeeAddress && !makers.some((m) => m.address === l.payeeAddress) && <option value={l.payeeAddress}>{l.payeeLabel || l.payeeAddress}</option>}
              </select>
              <input className="w-28 rounded-lg border bg-transparent px-3 py-2" placeholder="₦" inputMode="decimal" value={l.ngnAmount} onChange={(e) => setLine(i, { ngnAmount: e.target.value })} />
              <button className="px-2 text-neutral-500" aria-label="Remove line" onClick={() => setDraft({ ...draft, costSheet: draft.costSheet.filter((_, j) => j !== i) })}>
                ✕
              </button>
            </div>
          ))}
          <button className="text-sm underline" onClick={() => setDraft({ ...draft, costSheet: [...draft.costSheet, { payeeLabel: "", payeeAddress: "", ngnAmount: "" }] })}>
            + Add maker share
          </button>
          <p className="text-sm">Makers get ₦{total(draft).toLocaleString("en-NG")} per sale.</p>
          {makers.length === 0 && <p className="text-xs text-amber-600">Invite makers first (Makers section); they appear here once they&apos;ve joined.</p>}
          {error && <p className="text-red-600">{error}</p>}
          <div className="flex gap-2">
            <button className="rounded-lg bg-black px-3 py-2 text-white disabled:opacity-40 dark:bg-white dark:text-black" disabled={!canOwner || busy} onClick={save}>
              {busy ? "Signing…" : "Save (sign with MetaMask)"}
            </button>
            <button className="rounded-lg border px-3 py-2" onClick={() => setDraft(undefined)}>
              Cancel
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
