"use client";

import { IconCircleCheck, IconCircleX } from "@tabler/icons-react";
import { useCallback, useEffect, useState } from "react";
import { createPublicClient, custom, erc20Abi, formatUnits, getAddress, http, type Address, type EIP1193Provider, type Hash } from "viem";
import { celo } from "viem/chains";
import { verifyTx } from "@celo/attribution-tags";
import { createTaggedWalletClient } from "@/lib/dozi/clients";
import { doziClaimsAbi } from "@/lib/dozi/abi/doziClaims";
import { V1 } from "@/lib/dozi/deployments";

const CLAIMS = V1.address;
const CNGN = V1.token;
const TAG = process.env.NEXT_PUBLIC_ATTRIBUTION_TAG;
const publicClient = createPublicClient({ chain: celo, transport: http() });
const short = (a: string) => `${a.slice(0, 6)}…${a.slice(-4)}`;

declare global {
  interface Window {
    ethereum?: EIP1193Provider;
  }
}

type ClaimInfo = { payee: Address; createdAt: bigint; settled: boolean; amount: bigint; decimals: number; paused: boolean };

export function LegacyClaim({ claimId }: { claimId: string }) {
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
    <div className="font-mono text-sm">
      <p className="dz-label">Claim #{claimId} · v1</p>

      {info === undefined && !error && <p className="mt-6">Loading…</p>}
      {info === undefined && error && <p className="mt-6 dz-err">{error}</p>}
      {info === null && <p className="mt-6">There is no claim #{claimId}. Check the link you were sent.</p>}

      {info && (
        <>
          <h1 className="mt-2 dz-title break-all text-4xl sm:text-5xl">₦{naira}</h1>
          <p className="dz-muted">
            in cNGN, for {short(info.payee)} · locked {new Date(Number(info.createdAt) * 1000).toLocaleDateString()}
          </p>

          {info.settled ? (
            <p className="mt-6 dz-card border-lemon p-3 dz-ok">
              {tx ? "Claimed. The cNGN is in your wallet." : "This payment has already been claimed."}
            </p>
          ) : info.paused ? (
            <p className="mt-6 dz-warn">Claims are paused by the seller for now. Your payment is safe; try again later.</p>
          ) : (
            <section className="mt-6 space-y-3">
              <p>Only the wallet {short(info.payee)} can claim this. It needs a little CELO for the network fee.</p>
              {!account ? (
                <button className="dz-btn" onClick={connect}>
                  Connect wallet
                </button>
              ) : chainId !== celo.id ? (
                <button className="dz-chip px-3 py-1.5" onClick={switchToCelo}>
                  Switch to Celo
                </button>
              ) : !isPayee ? (
                <p className="text-lemon">
                  Connected as {short(account)}, which isn&apos;t the payee. Switch to {short(info.payee)} in your wallet.
                </p>
              ) : (
                <button className="dz-btn" disabled={busy || !TAG} onClick={claim}>
                  {busy ? "Claiming…" : `Claim ₦${naira}`}
                </button>
              )}
              {!TAG && <p className="dz-err">This site is missing its attribution tag, so claiming is disabled.</p>}
            </section>
          )}

          {tx && (
            <p className="mt-4">
              Transaction:{" "}
              <a className="dz-link" href={`https://celoscan.io/tx/${tx.hash}`} target="_blank" rel="noreferrer">
                {short(tx.hash)}
              </a>
              {tx.tagged !== undefined && <> · tag {tx.tagged ? <IconCircleCheck size={14} className="inline-block align-[-2px]" aria-hidden /> : <IconCircleX size={14} className="inline-block align-[-2px]" aria-hidden />}</>}
            </p>
          )}
          {error && <p className="mt-4 dz-err">{error}</p>}
        </>
      )}
    </div>
  );
}
