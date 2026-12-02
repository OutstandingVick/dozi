"use client";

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

  return (
    <main className="mx-auto max-w-2xl px-4 py-10 font-mono text-sm">
      <h1 className="text-2xl font-bold">Dozi · owner</h1>
      <p className="mt-1 text-neutral-500">
        Payee allowlist for DoziClaims{" "}
        <a className="underline" href={`https://celoscan.io/address/${CLAIMS}`} target="_blank" rel="noreferrer">
          {short(CLAIMS)}
        </a>
        {" "}(v{ACTIVE.version}). Dozi can only pay addresses on this list.
      </p>

      {ACTIVE.version === 2 && <MigratePayees canSend={ready} add={async (a) => void (await send("addPayee", a))} refreshKey={txs.length} />}

      {!TAG && <p className="mt-6 rounded border border-red-500 p-3 text-red-600">NEXT_PUBLIC_ATTRIBUTION_TAG is not set. Untagged transactions are refused.</p>}

      <section className="mt-8 space-y-2">
        {!account ? (
          <button className="rounded bg-black px-4 py-2 text-white dark:bg-white dark:text-black" onClick={connect}>
            Connect MetaMask
          </button>
        ) : (
          <>
            <p>Connected: {account}</p>
            {!onCelo && (
              <button className="rounded border px-3 py-1" onClick={switchToCelo}>
                Switch to Celo mainnet
              </button>
            )}
            {!isOwner && <p className="text-amber-600">This wallet is not the owner ({short(OWNER)}). Its calls will revert.</p>}
          </>
        )}
      </section>

      <section className="mt-8">
        <h2 className="mb-2 font-bold">Payees</h2>
        <ul className="divide-y rounded border">
          {SUGGESTED.map(({ role, address }) => (
            <li key={address} className="flex flex-wrap items-center gap-3 p-3">
              <span className="w-14">{role}</span>
              <span className="flex-1 break-all">{address}</span>
              <span className={status[address] ? "text-green-600" : "text-neutral-400"}>{status[address] ? "allowlisted" : "not listed"}</span>
              <button className="rounded border px-2 py-1 disabled:opacity-40" disabled={!ready || status[address]} onClick={() => send("addPayee", address).catch(() => undefined)}>
                Add
              </button>
              <button className="rounded border px-2 py-1 disabled:opacity-40" disabled={!ready || !status[address]} onClick={() => send("removePayee", address).catch(() => undefined)}>
                Remove
              </button>
            </li>
          ))}
        </ul>

        <div className="mt-4 flex flex-wrap gap-2">
          <input
            className="min-w-0 flex-1 rounded border bg-transparent px-2 py-1"
            placeholder="0x… any address"
            value={input}
            onChange={(e) => {
              setInput(e.target.value.trim());
              if (isAddress(e.target.value.trim())) refresh([getAddress(e.target.value.trim())]).catch(() => undefined);
            }}
          />
          <button className="rounded border px-3 py-1 disabled:opacity-40" disabled={!ready || !typed} onClick={() => typed && send("addPayee", typed).catch(() => undefined)}>
            Add payee
          </button>
          <button className="rounded border px-3 py-1 disabled:opacity-40" disabled={!ready || !typed} onClick={() => typed && send("removePayee", typed).catch(() => undefined)}>
            Remove payee
          </button>
        </div>
        {typed && <p className="mt-1 text-neutral-500">{status[typed] ? "allowlisted" : "not listed"}</p>}
      </section>

      <section className="mt-10">
        <h2 className="mb-2 font-bold">Products &amp; cost sheets</h2>
        <ProductsPanel canOwner={ready} signAction={signAction} />
      </section>

      <section className="mt-10">
        <h2 className="mb-2 font-bold">Makers</h2>
        <InvitesPanel canOwner={ready} signAction={signAction} addPayee={(a) => send("addPayee", a)} />
      </section>

      {!unavailable && (
        <section className="mt-10">
          <h2 className="mb-2 font-bold">Held for your review</h2>
          <HeldQueue orders={orders} canDecide={!!wallet && account === OWNER} decide={decide} />
        </section>
      )}

      <section className="mt-10">
        <h2 className="mb-2 font-bold">Altana mandate</h2>
        <AltanaPanel claimsAgent={claimsAgent} canOwner={ready} setAgent={async (a) => void (await send("setAgent", a))} />
      </section>

      <section className="mt-10">
        <h2 className="mb-2 font-bold">Orders</h2>
        <OrdersList orders={orders} unavailable={unavailable} />
      </section>

      {busy && <p className="mt-4">Waiting for wallet / confirmation…</p>}
      {error && <p className="mt-4 text-red-600">{error}</p>}

      {txs.length > 0 && (
        <section className="mt-8">
          <h2 className="mb-2 font-bold">Transactions</h2>
          <ul className="space-y-1">
            {txs.map((t) => (
              <li key={t.hash}>
                {t.action}({short(t.target)}) ·{" "}
                <a className="underline" href={`https://celoscan.io/tx/${t.hash}`} target="_blank" rel="noreferrer">
                  {short(t.hash)}
                </a>{" "}
                · {t.status}
                {t.tag && <> · tag {t.tag === "ok" ? `✔ ${TAG}` : "✖ missing"}</>}
              </li>
            ))}
          </ul>
        </section>
      )}
    </main>
  );
}
