"use client";

import { useCallback, useEffect, useState } from "react";
import { createPublicClient, custom, erc20Abi, formatUnits, getAddress, http, type Address, type EIP1193Provider, type Hash } from "viem";
import { celo } from "viem/chains";
import { verifyTx } from "@celo/attribution-tags";
import { createTaggedWalletClient } from "@/lib/dozi/clients";
import { doziClaimsAbi } from "@/lib/dozi/abi/doziClaims";
import deployment from "@/deployments/42220.json";

const CLAIMS = getAddress(deployment.address);
const CNGN = getAddress(deployment.token);
const TAG = process.env.NEXT_PUBLIC_ATTRIBUTION_TAG;
const publicClient = createPublicClient({ chain: celo, transport: http() });
const short = (a: string) => `${a.slice(0, 6)}…${a.slice(-4)}`;

declare global {
  interface Window {
    ethereum?: EIP1193Provider;
  }
}

type ClaimInfo = { payee: Address; createdAt: bigint; settled: boolean; amount: bigint; decimals: number; paused: boolean };

export function ClaimClient({ claimId }: { claimId: string }) {
  const id = /^\d+$/.test(claimId) ? BigInt(claimId) : undefined;
  const [info, setInfo] = useState<ClaimInfo | null>();
  const [account, setAccount] = useState<Address>();
  const [chainId, setChainId] = useState<number>();
  const [busy, setBusy] = useState(false);
  const [tx, setTx] = useState<{ hash: Hash; tagged?: boolean }>();
  const [error, setError] = useState<string>();

  const load = useCallback(async () => {
    if (id === undefined || id === 0n) return setInfo(null);
    const [[payee, createdAt, settled, , amount], decimals, paused] = await Promise.all([
      publicClient.readContract({ address: CLAIMS, abi: doziClaimsAbi, functionName: "claims", args: [id] }),
      publicClient.readContract({ address: CNGN, abi: erc20Abi, functionName: "decimals" }),
      publicClient.readContract({ address: CLAIMS, abi: doziClaimsAbi, functionName: "paused" }),
    ]);
    setInfo(payee === "0x0000000000000000000000000000000000000000" ? null : { payee, createdAt, settled, amount, decimals, paused });
  }, [id]);

  useEffect(() => {
    // Public RPCs occasionally drop or rate-limit a request: retry a few times before giving up.
    const t = setTimeout(async () => {
      for (let i = 0; i < 3; i++) {
        try {
          await load();
          setError(undefined);
          return;
        } catch (e) {
          if (i === 2) setError(`Couldn't read the claim: ${e instanceof Error ? e.message.split("\n")[0] : String(e)}`);
          await new Promise((r) => setTimeout(r, 1500));
        }
      }
    }, 0);
    return () => clearTimeout(t);
  }, [load]);

  async function connect() {
    setError(undefined);
    const eth = window.ethereum;
    if (!eth) return setError("No wallet found. Open this link in your wallet app's browser (MetaMask, Valora, MiniPay…).");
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
    setChainId(celo.id);
  }

  async function claim() {
    if (!account || id === undefined || !TAG || !window.ethereum) return;
    setBusy(true);
    setError(undefined);
    try {
      const wallet = createTaggedWalletClient({ account, chain: celo, transport: custom(window.ethereum), attributionTag: TAG });
      const hash = await wallet.writeContract({ address: CLAIMS, abi: doziClaimsAbi, functionName: "claim", args: [id], account, chain: celo });
      setTx({ hash });
      const r = await publicClient.waitForTransactionReceipt({ hash });
      if (r.status !== "success") throw new Error("the claim transaction reverted");
      const decoded = await verifyTx({ client: publicClient, hash }).catch(() => null);
      setTx({ hash, tagged: !!decoded?.codes.includes(TAG) });
      // Public RPCs lag a block: retry the read until the claim shows as settled.
      for (let i = 0; i < 10; i++) {
        const [, , settled] = await publicClient.readContract({ address: CLAIMS, abi: doziClaimsAbi, functionName: "claims", args: [id] });
        if (settled) break;
        await new Promise((res) => setTimeout(res, 1500));
      }
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message.split("\n")[0] : String(e));
    } finally {
      setBusy(false);
    }
  }

  const naira = info ? Number(formatUnits(info.amount, info.decimals)).toLocaleString("en-NG") : "";
  const isPayee = !!account && !!info && account.toLowerCase() === info.payee.toLowerCase();

  return (
    <main className="mx-auto max-w-md px-4 py-10 font-mono text-sm">
      <p className="text-neutral-500">Dozi · claim #{claimId}</p>

      {info === undefined && !error && <p className="mt-6">Loading…</p>}
      {info === undefined && error && <p className="mt-6 text-red-600">{error}</p>}
      {info === null && <p className="mt-6">There is no claim #{claimId}. Check the link you were sent.</p>}

      {info && (
        <>
          <h1 className="mt-2 text-3xl font-bold">₦{naira}</h1>
          <p className="text-neutral-500">
            in cNGN, for {short(info.payee)} · locked {new Date(Number(info.createdAt) * 1000).toLocaleDateString()}
          </p>

          {info.settled ? (
            <p className="mt-6 rounded border border-green-600 p-3 text-green-700">
              {tx ? "Claimed. The cNGN is in your wallet." : "This payment has already been claimed."}
            </p>
          ) : info.paused ? (
            <p className="mt-6 rounded border border-amber-500 p-3">Claims are paused by the seller for now. Your payment is safe; try again later.</p>
          ) : (
            <section className="mt-6 space-y-3">
              <p>Only the wallet {short(info.payee)} can claim this. It needs a little CELO for the network fee.</p>
              {!account ? (
                <button className="rounded bg-black px-4 py-2 text-white dark:bg-white dark:text-black" onClick={connect}>
                  Connect wallet
                </button>
              ) : chainId !== celo.id ? (
                <button className="rounded border px-3 py-1" onClick={switchToCelo}>
                  Switch to Celo
                </button>
              ) : !isPayee ? (
                <p className="text-amber-600">
                  Connected as {short(account)}, which isn&apos;t the payee. Switch to {short(info.payee)} in your wallet.
                </p>
              ) : (
                <button className="rounded bg-black px-4 py-2 text-white disabled:opacity-50 dark:bg-white dark:text-black" disabled={busy || !TAG} onClick={claim}>
                  {busy ? "Claiming…" : `Claim ₦${naira}`}
                </button>
              )}
              {!TAG && <p className="text-red-600">This site is missing its attribution tag, so claiming is disabled.</p>}
            </section>
          )}

          {tx && (
            <p className="mt-4">
              Transaction:{" "}
              <a className="underline" href={`https://celoscan.io/tx/${tx.hash}`} target="_blank" rel="noreferrer">
                {short(tx.hash)}
              </a>
              {tx.tagged !== undefined && <> · tag {tx.tagged ? "✔" : "✖"}</>}
            </p>
          )}
          {error && <p className="mt-4 text-red-600">{error}</p>}
        </>
      )}
    </main>
  );
}
