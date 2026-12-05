"use client";

import { useCallback, useEffect, useState } from "react";
import { createPublicClient, formatEther, http, type Address, type Hex } from "viem";
import { celo } from "viem/chains";

type Mandate = {
  permissions: { calls: ({ to: Address; signature?: string })[]; spend: { limit: string; period: string; token: Address }[] };
  expiry: number;
};
type SessionRecord = { walletAddress: Address; keyId: Hex; expiry: number; grantTx?: Hex; revokedAt?: string; revokeTx?: Hex; permissions: Mandate["permissions"] };
type AltanaState = { sessionKey: { address: Address; publicKey: Hex } | null; mandate: Mandate; session: SessionRecord | null; spentTodayUsdt: string };
type PasskeyWallet = { address: Address; signer: unknown };

const TAG = process.env.NEXT_PUBLIC_ATTRIBUTION_TAG;
const publicClient = createPublicClient({ chain: celo, transport: http() });
const short = (a: string) => `${a.slice(0, 6)}…${a.slice(-4)}`;
const tokenName = (a: string) =>
  ({ "0x48065fbbe25f71c9282ddf5e1cd6d6a887483d5e": "USD₮", "0xf6829d7393dae24509eb1e52ee8e572e2e271a4f": "cNGN" })[a.toLowerCase()] ?? short(a);
const callName = (c: { to: Address; signature?: string }) =>
  c.signature?.startsWith("createClaims") ? "DoziClaims.createClaims" : c.signature?.startsWith("approve") ? `${tokenName(c.to)}.approve` : c.to.toLowerCase() === "0xa9aa0a64769cbed4d3b1ceb4df01cde915c235b3" ? "Textile reactor (swaps)" : short(c.to);

/** Altana SDK, loaded only when the owner uses the panel (it's large and browser-only here). */
async function altana() {
  const sdk = await import("@altananetwork/sdk");
  return { sdk, client: sdk.createClient({ chains: [sdk.CELO], appCode: TAG }) };
}

export function AltanaPanel({ claimsAgent, setAgent, canOwner }: { claimsAgent?: Address; setAgent: (a: Address) => Promise<void>; canOwner: boolean }) {
  const [state, setState] = useState<AltanaState>();
  const [wallet, setWallet] = useState<PasskeyWallet>();
  const [celoBal, setCeloBal] = useState<bigint>();
  const [quote, setQuote] = useState<{ lines: string[]; neededWei: bigint; complete: boolean }>();
  const [busy, setBusy] = useState<string>();
  const [msg, setMsg] = useState<string>();
  const [now, setNow] = useState(0);

  const load = useCallback(async () => {
    const r = await fetch("/api/altana", { cache: "no-store" }).catch(() => undefined);
    if (r?.ok) setState((await r.json()) as AltanaState);
    setNow(Date.now());
  }, []);
  useEffect(() => {
    const t = setTimeout(load, 0);
    return () => clearTimeout(t);
  }, [load]);
  useEffect(() => {
    const addr = wallet?.address ?? state?.session?.walletAddress;
    if (addr) publicClient.getBalance({ address: addr }).then(setCeloBal).catch(() => undefined);
  }, [wallet, state]);

  async function run(label: string, fn: () => Promise<void>) {
    setBusy(label);
    setMsg(undefined);
    try {
      await fn();
    } catch (e) {
      setMsg(e instanceof Error ? e.message.split("\n")[0] : String(e));
    } finally {
      setBusy(undefined);
    }
  }

  /** The session key as a public-only signer: grant needs its address and public key, never its private key. */
  function sessionSigner() {
    const k = state!.sessionKey!;
    return { type: "privateKey" as const, address: k.address, publicKey: k.publicKey, signDigest: async (): Promise<Hex> => { throw new Error("the session key stays on Dozi's server"); } };
  }

  function grantArgs(w: PasskeyWallet) {
    const m = state!.mandate;
    return {
      wallet: w as never,
      signer: w.signer as never,
      sessionSigner: sessionSigner(),
      permissions: { calls: m.permissions.calls, spend: m.permissions.spend.map((s) => ({ ...s, limit: BigInt(s.limit), period: s.period as "day" })) },
      expiry: m.expiry,
      chainId: 42220,
    };
  }

  if (!state) return <p className="dz-muted">Mandate status is available when running locally.</p>;
  const s = state.session;
  const active = s && !s.revokedAt && s.expiry * 1000 > now;
  const payingWallet = wallet?.address ?? s?.walletAddress;

  return (
    <div className="space-y-3">
      <p className="inline-flex items-center gap-2 rounded-full bg-paper/[0.06] px-3 py-1 font-mono text-[11px] text-paper/70">
        <span className={`h-2 w-2 rounded-full ${active ? "bg-[#1fbf6b]" : "bg-paper/40"}`} /> Optional mode · {active ? "mandate active" : "Dozi runs from its own wallet"}
      </p>
      {!state.sessionKey && <p className="text-lemon">Run <code>npx tsx scripts/altana-grant.ts</code> first to create Dozi&apos;s session key.</p>}

      {s && (
        <div className="dz-card p-3">
          <p>
            Session {active ? <span className="dz-ok">active</span> : s.revokedAt ? <span className="dz-err">revoked</span> : <span className="dz-muted">expired</span>} · wallet{" "}
            <a className="dz-link" href={`https://celoscan.io/address/${s.walletAddress}`} target="_blank" rel="noreferrer">
              {short(s.walletAddress)}
            </a>
          </p>
          <p className="dz-muted">
            Caps: {s.permissions.spend?.map((c) => `${Number(c.limit) / 1e6} ${tokenName(c.token!)}/${c.period}`).join(", ")} · Dozi converted today: {state.spentTodayUsdt} USD₮
          </p>
          <p className="dz-muted">Allowed: {s.permissions.calls?.map(callName).join(", ")}</p>
          <p className="dz-muted">Expires {new Date(s.expiry * 1000).toLocaleString()}</p>
          {s.grantTx && (
            <p>
              Grant tx:{" "}
              <a className="dz-link" href={`https://celoscan.io/tx/${s.grantTx}`} target="_blank" rel="noreferrer">
                {short(s.grantTx)}
              </a>
            </p>
          )}
          {s.revokeTx && (
            <p>
              Revoke tx:{" "}
              <a className="dz-link" href={`https://celoscan.io/tx/${s.revokeTx}`} target="_blank" rel="noreferrer">
                {short(s.revokeTx)}
              </a>
            </p>
          )}
          {active && (
            <button
              className="mt-2 dz-danger"
              disabled={!!busy}
              onClick={() =>
                run("revoke", async () => {
                  const { client } = await altana();
                  const w = wallet ?? (await client.recoverFromPasskey({ chainId: 42220 }));
                  if (w.address.toLowerCase() !== s.walletAddress.toLowerCase()) throw new Error(`that passkey controls ${short(w.address)}, not ${short(s.walletAddress)}`);
                  const res = await client.revokeSession({ wallet: w as never, signer: w.signer as never, session: s.keyId, chainId: 42220 });
                  if (res.status !== "revoked") throw new Error(`revoke ${res.status}`);
                  await fetch("/api/altana/revoked", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ revokeTx: res.transactionHash }) });
                  setMsg(`Revoked. Dozi can no longer sign. Tx ${res.transactionHash ?? "(pending)"}`);
                  await load();
                })
              }
            >
              {busy === "revoke" ? "Revoking…" : "Revoke (passkey)"}
            </button>
          )}
        </div>
      )}

      {!active && state.sessionKey && (
        <div className="rounded-3xl bg-blue p-4">
          <p className="font-display text-lg font-bold">Grant Dozi a mandate</p>
          <p className="dz-muted">
            Allow: {state.mandate.permissions.calls.map(callName).join(", ")}. Caps:{" "}
            {state.mandate.permissions.spend.map((c) => `${Number(c.limit) / 1e6} ${tokenName(c.token)}/${c.period}`).join(", ")}. Expires {new Date(state.mandate.expiry * 1000).toLocaleDateString()}.
          </p>
          <p className="dz-muted">Dozi&apos;s session key: {short(state.sessionKey.address)} (its private key never leaves Dozi&apos;s server).</p>
          {!wallet ? (
            <div className="mt-2 flex flex-wrap gap-2">
              <button
                className="dz-chip px-3 py-1.5"
                disabled={!!busy}
                onClick={() =>
                  run("create", async () => {
                    const { client } = await altana();
                    setWallet(await client.createPasskeyWallet({ name: "Dozi owner" }));
                  })
                }
              >
                {busy === "create" ? "Waiting for passkey…" : "Create passkey wallet"}
              </button>
              <button
                className="dz-chip px-3 py-1.5"
                disabled={!!busy}
                onClick={() =>
                  run("recover", async () => {
                    const { client } = await altana();
                    setWallet(await client.recoverFromPasskey({ chainId: 42220 }));
                  })
                }
              >
                Use existing passkey
              </button>
            </div>
          ) : (
            <div className="mt-2 space-y-2">
              <p>
                Passkey wallet {wallet.address} · {celoBal === undefined ? "…" : `${formatEther(celoBal)} CELO`}
              </p>
              <button
                className="dz-chip px-3 py-1.5"
                disabled={!!busy}
                onClick={() =>
                  run("quote", async () => {
                    const { sdk, client } = await altana();
                    const q = await client.quoteGrantSession(grantArgs(wallet) as never);
                    const native = q.balances.filter((b) => b.token === "0x0000000000000000000000000000000000000000").reduce((n, b) => n + b.needed, 0n);
                    setQuote({ lines: q.lines.map((l) => sdk.formatQuoteLine(l, sdk.CELO)), neededWei: native, complete: q.complete });
                  })
                }
              >
                {busy === "quote" ? "Quoting…" : "Get exact fee quote"}
              </button>
              {quote && (
                <div className="dz-tile">
                  {quote.lines.map((l) => (
                    <p key={l}>{l}</p>
                  ))}
                  <p className="font-bold">Total: {formatEther(quote.neededWei)} CELO{quote.complete ? "" : " (some legs are priced only after the first write)"}</p>
                  {celoBal !== undefined && celoBal < quote.neededWei && <p className="text-lemon">Send at least {formatEther(quote.neededWei - celoBal)} more CELO to {wallet.address} first.</p>}
                  <button
                    className="mt-2 dz-btn px-3 py-1.5 text-sm"
                    disabled={!!busy || (celoBal !== undefined && celoBal < quote.neededWei)}
                    onClick={() =>
                      run("grant", async () => {
                        const { sdk, client } = await altana();
                        const g = await client.grantSession(grantArgs(wallet) as never);
                        if (g.status !== "granted") throw new Error(`grant ${g.status}`);
                        const res = await fetch("/api/altana/session", {
                          method: "POST",
                          headers: { "content-type": "application/json" },
                          body: JSON.stringify({ ...sdk.serializeSession(g), keyId: g.keyId, grantTx: g.transactionHash }),
                        });
                        if (!res.ok) throw new Error(((await res.json()) as { error?: string }).error);
                        setMsg(`Granted. Tx ${g.transactionHash}`);
                        setQuote(undefined);
                        await load();
                      })
                    }
                  >
                    {busy === "grant" ? "Granting…" : `Confirm grant and pay ~${formatEther(quote.neededWei)} CELO`}
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {payingWallet && claimsAgent && claimsAgent.toLowerCase() !== payingWallet.toLowerCase() && (
        <div className="dz-warn">
          <p>
            DoziClaims&apos; agent is {short(claimsAgent)}. In Altana mode Dozi pays from the passkey wallet {short(payingWallet)}, so point the agent there.
          </p>
          <button className="mt-2 dz-chip px-3 py-1.5" disabled={!canOwner || !!busy} onClick={() => run("setAgent", () => setAgent(payingWallet))}>
            {busy === "setAgent" ? "Confirm in MetaMask…" : "Set DoziClaims agent (MetaMask)"}
          </button>
        </div>
      )}
      {msg && <p className="break-all">{msg}</p>}
    </div>
  );
}
