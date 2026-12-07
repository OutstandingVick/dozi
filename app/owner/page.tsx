"use client";

import { IconArrowUpRight, IconCircleCheck, IconCircleX } from "@tabler/icons-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { createPublicClient, custom, getAddress, http, isAddress, type Address, type EIP1193Provider, type Hash } from "viem";
import { celo } from "viem/chains";
import { verifyTx } from "@celo/attribution-tags";
import { createTaggedWalletClient } from "@/lib/dozi/clients";
import { doziClaimsAbi } from "@/lib/dozi/abi/doziClaims";
import { activeClaims } from "@/lib/dozi/deployments";
import { HeldQueue, OrdersList, useOrders } from "./Orders";
import { AltanaPanel } from "./AltanaPanel";
import { InvitesPanel } from "./Invites";
import { ProductsPanel } from "./Products";
import { ownerActionMessage } from "@/lib/dozi/ownerAction";
import { MigratePayees } from "./MigratePayees";
import { decisionMessage, type Decision } from "@/lib/dozi/decisionMessage";
import { AppBar } from "@/components/ui/Frame";
import { OwnerNav } from "@/components/owner/OwnerNav";
import { OwnerStats } from "@/components/owner/OwnerStats";

const ACTIVE = activeClaims();
const CLAIMS = ACTIVE.address;
const OWNER = ACTIVE.owner;
const TAG = process.env.NEXT_PUBLIC_ATTRIBUTION_TAG;
const SUGGESTED: { role: string; address: Address }[] = [
  { role: "tailor", address: "0x84aF458CD8F79503ececc815F157208503fc6436" },
  { role: "rider", address: "0x5e632721C8fC55036CA1668f8E12135AF425Ab3b" },
];

type TxRow = { action: string; target: Address; hash: Hash; status: "pending" | "success" | "reverted"; tag?: "ok" | "missing" };

declare global {
  interface Window {
    ethereum?: EIP1193Provider;
  }
}

const publicClient = createPublicClient({ chain: celo, transport: http() });
const short = (a: string) => `${a.slice(0, 6)}…${a.slice(-4)}`;

export default function OwnerPage() {
  const [account, setAccount] = useState<Address>();
  const [chainId, setChainId] = useState<number>();
  const [input, setInput] = useState("");
  const [status, setStatus] = useState<Record<string, boolean>>({});
  const [txs, setTxs] = useState<TxRow[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  const [claimsAgent, setClaimsAgent] = useState<Address>();
  const { orders, unavailable, reload } = useOrders();

  const wallet = useMemo(() => {
    if (!account || !TAG || typeof window === "undefined" || !window.ethereum) return undefined;
    return createTaggedWalletClient({ account, chain: celo, transport: custom(window.ethereum), attributionTag: TAG });
  }, [account]);

  const refresh = useCallback(async (addrs: Address[]) => {
    const entries = await Promise.all(
      addrs.map(async (a) => [a, await publicClient.readContract({ address: CLAIMS, abi: doziClaimsAbi, functionName: "isPayee", args: [a] })] as const),
    );
    setStatus((s) => ({ ...s, ...Object.fromEntries(entries) }));
  }, []);

  useEffect(() => {
    publicClient.readContract({ address: CLAIMS, abi: doziClaimsAbi, functionName: "agent" }).then(setClaimsAgent).catch(() => undefined);
  }, [txs]);

  useEffect(() => {
    // Async on-chain read: state is set when the RPC answers, not synchronously in the effect.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    refresh(SUGGESTED.map((s) => s.address)).catch(() => undefined);
    const eth = window.ethereum;
    if (!eth) return;
    const onAccounts = (a: string[]) => setAccount(a[0] ? getAddress(a[0]) : undefined);
    const onChain = (id: string) => setChainId(Number(id));
    eth.on("accountsChanged", onAccounts);
    eth.on("chainChanged", onChain);
    return () => {
      eth.removeListener("accountsChanged", onAccounts);
      eth.removeListener("chainChanged", onChain);
    };
  }, [refresh]);

  async function connect() {
    setError(undefined);
    const eth = window.ethereum;
    if (!eth) return setError("No browser wallet found. Install MetaMask.");
    const [a] = await eth.request({ method: "eth_requestAccounts" });
    setAccount(getAddress(a));
    setChainId(Number(await eth.request({ method: "eth_chainId" })));
  }

  async function switchWallet() {
    setError(undefined);
    const eth = window.ethereum;
    if (!eth) return;
    // Re-opens the wallet's account picker so a different account can be chosen.
    await eth.request({ method: "wallet_requestPermissions", params: [{ eth_accounts: {} }] }).catch(() => undefined);
    const [a] = await eth.request({ method: "eth_accounts" });
    setAccount(a ? getAddress(a) : undefined);
  }

  async function switchToCelo() {
    const eth = window.ethereum!;
    try {
      await eth.request({ method: "wallet_switchEthereumChain", params: [{ chainId: "0xa4ec" }] });
    } catch {
      await eth.request({
        method: "wallet_addEthereumChain",
        params: [{ chainId: "0xa4ec", chainName: "Celo", nativeCurrency: { name: "CELO", symbol: "CELO", decimals: 18 }, rpcUrls: ["https://forno.celo.org"], blockExplorerUrls: ["https://celoscan.io"] }],
      });
    }
  }

  async function send(action: "addPayee" | "removePayee" | "setAgent", target: Address): Promise<Hash | undefined> {
    if (!wallet || !account) return;
    setError(undefined);
    setBusy(true);
    try {
      const hash = await wallet.writeContract({ address: CLAIMS, abi: doziClaimsAbi, functionName: action, args: [target], account, chain: celo });
      setTxs((t) => [{ action, target, hash, status: "pending" }, ...t]);
      const receipt = await publicClient.waitForTransactionReceipt({ hash });
      const decoded = await verifyTx({ client: publicClient, hash }).catch(() => null);
      const tag = decoded?.codes.includes(TAG!) ? "ok" : "missing";
      setTxs((t) => t.map((r) => (r.hash === hash ? { ...r, status: receipt.status, tag } : r)));
      await refresh([target]);
      return hash;
    } catch (e) {
      setError(e instanceof Error ? e.message.split("\n")[0] : String(e));
      throw e;
    } finally {
      setBusy(false);
    }
  }

  /** Owner-signed authorization for server actions (works from any device). */
  async function signAction(action: string, payload: unknown) {
    if (!wallet || !account) throw new Error("connect the owner wallet");
    const issuedAt = Date.now();
    const signature = await wallet.signMessage({ account, message: ownerActionMessage(action, payload, issuedAt) });
    return { issuedAt, signature };
  }

  async function decide(id: string, decision: Decision) {
    if (!wallet || !account) throw new Error("connect the owner wallet");
    const issuedAt = Date.now();
    const signature = await wallet.signMessage({ account, message: decisionMessage(id, decision, issuedAt) });
    const res = await fetch(`/api/orders/${id}/decision`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ decision, issuedAt, signature }),
    });
    if (!res.ok) throw new Error(((await res.json().catch(() => ({}))) as { error?: string }).error ?? `HTTP ${res.status}`);
    await reload();
  }

  const typed = isAddress(input) ? getAddress(input) : undefined;
  const isOwner = account === OWNER;
  const onCelo = chainId === celo.id;
  const ready = !!wallet && isOwner && onCelo && !busy;

  const held = orders.filter((o) => o.status === "held").length;
  const NAV = [
    ["held", `Review${held ? ` (${held})` : ""}`],
    ["orders", "Orders"],
    ["products", "Products"],
    ["suppliers", "Suppliers"],
    ["mandate", "Mandate"],
    ["payees", "Payees"],
  ] as const;

  return (
    <div className="dz-owner min-h-[100svh] w-full bg-ink text-paper">
      <AppBar section="Owner" right={`DoziClaims v${ACTIVE.version}`} />
    <main className="mx-auto w-full max-w-6xl pb-24 text-[15px]">
      <header className="z-10 bg-ink/95 px-4 pt-5 pb-3 backdrop-blur sm:sticky sm:top-0 sm:px-6">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div className="min-w-0">
            <p className="dz-label">Owner console</p>
            <h1 className="dz-title mt-1 text-3xl sm:text-4xl">Dashboard</h1>
            <a
              className="mt-2 inline-flex items-center gap-2 rounded-full bg-paper/[0.06] px-3 py-1 font-mono text-[11px] text-paper/70 hover:text-lemon"
              href={`https://celoscan.io/address/${CLAIMS}`}
              target="_blank"
              rel="noreferrer"
            >
              <span className="h-1.5 w-1.5 rounded-full bg-lemon" /> DoziClaims v{ACTIVE.version} · {short(CLAIMS)} <IconArrowUpRight size={15} className="inline-block align-[-2px]" aria-hidden />
            </a>
          </div>
          {!account ? (
            <button className="dz-btn shrink-0 whitespace-nowrap px-5 py-2.5 text-sm font-semibold" onClick={connect}>
              Connect wallet
            </button>
          ) : !onCelo ? (
            <button className="dz-btn-ghost shrink-0 whitespace-nowrap px-3 py-1.5 text-sm" onClick={switchToCelo}>
              Switch to Celo
            </button>
          ) : (
            <span className={`inline-flex items-center gap-2 rounded-full px-4 py-2 font-mono text-[11px] ${isOwner ? "bg-lemon text-ink" : "border border-lemon text-lemon"}`}>
              <span className={`h-2 w-2 rounded-full ${isOwner ? "bg-[#1fbf6b]" : "bg-lemon"}`} />
              {isOwner ? "Owner" : "Not owner"} · {short(account)}
            </span>
          )}
        </div>
        <OwnerNav items={NAV} alert={held ? "held" : undefined} />
      </header>

      <div className="space-y-4 px-4 pt-4 sm:px-6">
        {!TAG && <p className="dz-err-box">NEXT_PUBLIC_ATTRIBUTION_TAG is not set. Untagged transactions are refused.</p>}
        {account && !isOwner && <p className="dz-warn">This wallet isn&apos;t the owner ({short(OWNER)}). You can look around, but changes will be refused. <button className="dz-link" onClick={switchWallet}>Switch wallet</button></p>}
        {!unavailable && <OwnerStats orders={orders} />}
        {ACTIVE.version === 2 && <MigratePayees canSend={ready} add={async (a) => void (await send("addPayee", a))} refreshKey={txs.length} />}

        {!unavailable && (
          <Card id="held" tone={held ? "lemon" : "ink"} title="Held for your review" hint="Held for your approval: Dozi paid no one. You’re notified by email when one lands here. Approve to pay the cost sheet, or reject.">
            <HeldQueue orders={orders} canDecide={!!wallet && account === OWNER} decide={decide} />
          </Card>
        )}

        <Card id="orders" title="Orders">
          <OrdersList orders={orders} unavailable={unavailable} />
        </Card>

        <Card id="products" title="Products & cost sheets" hint="What each sale pays each supplier (tailor, fabric vendor, dispatch rider), in naira.">
          <ProductsPanel canOwner={ready} signAction={signAction} />
        </Card>

        <Card id="suppliers" title="Suppliers" hint="Invite a supplier, they join with Google, then add them as a payee.">
          <InvitesPanel canOwner={ready} signAction={signAction} addPayee={(a) => send("addPayee", a)} />
        </Card>

        <Card id="mandate" title="Altana mandate" hint="What Dozi may do on its own: caps, allowed contracts, expiry. Revoke any time.">
          <AltanaPanel claimsAgent={claimsAgent} canOwner={ready} setAgent={async (a) => void (await send("setAgent", a))} />
        </Card>

        <Card id="payees" title="Payee allowlist" hint="On-chain list of who Dozi may ever pay. Invites add suppliers here; use this for anything else.">
          <details>
            <summary className="inline-flex cursor-pointer items-center gap-2 rounded-full bg-paper/[0.06] px-4 py-2 text-sm hover:bg-paper/10 hover:text-lemon">Manage addresses directly</summary>
            <ul className="mt-3 divide-y divide-paper/10 overflow-hidden rounded-3xl bg-paper/[0.04] text-sm">
              {SUGGESTED.map(({ role, address }) => (
                <li key={address} className="flex flex-wrap items-center gap-2 px-4 py-3">
                  <span className="w-14 capitalize">{role}</span>
                  <span className="min-w-0 flex-1 truncate font-mono text-xs">{address}</span>
                  <span className={`rounded-full px-2.5 py-0.5 font-mono text-[11px] ${status[address] ? "bg-lemon text-ink" : "border border-paper/30 text-paper/60"}`}>{status[address] ? "listed" : "not listed"}</span>
                  <button className="dz-chip" disabled={!ready || status[address]} onClick={() => send("addPayee", address).catch(() => undefined)}>
                    Add
                  </button>
                  <button className="dz-chip" disabled={!ready || !status[address]} onClick={() => send("removePayee", address).catch(() => undefined)}>
                    Remove
                  </button>
                </li>
              ))}
            </ul>
            <div className="mt-3 flex flex-wrap gap-2">
              <input
                className="min-w-0 flex-1 dz-input font-mono text-xs"
                placeholder="0x… any address"
                value={input}
                onChange={(e) => {
                  setInput(e.target.value.trim());
                  if (isAddress(e.target.value.trim())) refresh([getAddress(e.target.value.trim())]).catch(() => undefined);
                }}
              />
              <button className="dz-btn-ghost px-3 py-2" disabled={!ready || !typed} onClick={() => typed && send("addPayee", typed).catch(() => undefined)}>
                Add
              </button>
              <button className="dz-btn-ghost px-3 py-2" disabled={!ready || !typed} onClick={() => typed && send("removePayee", typed).catch(() => undefined)}>
                Remove
              </button>
            </div>
            {typed && <p className="mt-1 text-sm dz-muted">{status[typed] ? "listed" : "not listed"}</p>}
          </details>
        </Card>

        {txs.length > 0 && (
          <Card id="activity" title="Your transactions">
            <ul className="space-y-2 text-sm">
              {txs.map((t) => (
                <li key={t.hash} className="rounded-2xl bg-paper/[0.05] px-4 py-2.5">
                  {t.action}({short(t.target)}) ·{" "}
                  <a className="dz-link" href={`https://celoscan.io/tx/${t.hash}`} target="_blank" rel="noreferrer">
                    {short(t.hash)}
                  </a>{" "}
                  · {t.status}
                  {t.tag && <> · tag {t.tag === "ok" ? <><IconCircleCheck size={14} className="inline-block align-[-2px]" aria-hidden /> {TAG}</> : <><IconCircleX size={14} className="inline-block align-[-2px]" aria-hidden /> missing</>}</>}
                </li>
              ))}
            </ul>
          </Card>
        )}
      </div>

      {(busy || error) && (
        <div className={`fixed inset-x-4 bottom-4 z-20 mx-auto max-w-2xl rounded-full px-5 py-3 text-sm font-medium shadow-[0_8px_30px_rgba(10,26,74,0.45)] ${error ? "bg-[#ff8f8f] text-ink" : "bg-lemon text-ink"}`}>
          {error ?? "Waiting for MetaMask / confirmation…"}
          {error && (
            <button className="ml-3 underline" onClick={() => setError(undefined)}>
              dismiss
            </button>
          )}
        </div>
      )}
    </main>
    </div>
  );
}

function Card({ id, title, hint, tone = "ink", children }: { id: string; title: string; hint?: string; tone?: "ink" | "lemon"; children: React.ReactNode }) {
  const lemon = tone === "lemon";
  return (
    <section id={id} className={`scroll-mt-48 rounded-3xl p-5 sm:p-6 ${lemon ? "bg-lemon text-ink" : "border border-paper/10 bg-ink-2/50"}`}>
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="dz-title text-2xl">{title}</h2>
        <span className={`rounded-full px-2.5 py-0.5 font-mono text-[11px] ${lemon ? "bg-ink/10" : "bg-paper/[0.06] text-paper/60"}`}>#{id}</span>
      </div>
      {hint && <p className={`mt-1 mb-4 max-w-2xl text-sm ${lemon ? "text-ink/70" : "text-paper/60"}`}>{hint}</p>}
      {!hint && <div className="mb-4" />}
      {children}
    </section>
  );
}
