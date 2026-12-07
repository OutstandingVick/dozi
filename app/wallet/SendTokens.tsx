"use client";

import { useCallback, useEffect, useState } from "react";
import { createPublicClient, custom, formatUnits, getAddress, http, isAddress, parseAbi, parseUnits, type Address, type EIP1193Provider } from "viem";
import { celo } from "viem/chains";
import { verifyTx } from "@celo/attribution-tags";
import { createTaggedWalletClient } from "@/lib/dozi/clients";

const TAG = process.env.NEXT_PUBLIC_ATTRIBUTION_TAG;
const CNGN = getAddress("0xF6829D7393dAe24509eb1E52eE8e572e2E271a4f");
const abi = parseAbi(["function balanceOf(address) view returns (uint256)", "function decimals() view returns (uint8)", "function transfer(address to, uint256 value) returns (bool)"]);
const pub = createPublicClient({ chain: celo, transport: http() });

/**
 * Lets a supplier move their cNGN out of the Google-login wallet to any Celo address.
 * This is a normal transaction, so the wallet needs a little CELO for gas.
 */
export function SendTokens({ address, provider }: { address: Address; provider: EIP1193Provider | undefined }) {
  const [bal, setBal] = useState<{ cngn: bigint; celo: bigint; decimals: number }>();
  const [to, setTo] = useState("");
  const [amount, setAmount] = useState("");
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<{ hash: string; tagged: boolean }>();
  const [error, setError] = useState<string>();

  const refresh = useCallback(async () => {
    const [cngn, decimals, celoBal] = await Promise.all([
      pub.readContract({ address: CNGN, abi, functionName: "balanceOf", args: [address] }),
      pub.readContract({ address: CNGN, abi, functionName: "decimals" }),
      pub.getBalance({ address }),
    ]);
    setBal({ cngn, celo: celoBal, decimals });
  }, [address]);

  useEffect(() => {
    refresh().catch(() => undefined);
  }, [refresh]);

  async function send() {
    setError(undefined);
    setResult(undefined);
    if (!bal) return;
    if (!isAddress(to)) return setError("That isn't a valid Celo address.");
    if (getAddress(to) === address) return setError("That's this wallet. Paste the address you want to send to.");
    const value = amount.trim() ? parseUnits(amount.trim(), bal.decimals) : bal.cngn;
    if (value <= 0n || value > bal.cngn) return setError("Amount is zero or more than your balance.");
    if (bal.celo === 0n) return setError("This wallet has no CELO for the network fee. Send it about 0.01 CELO first.");
    if (!provider) return setError("Wallet not ready. Sign out and sign in again.");
    setBusy(true);
    try {
      const wallet = createTaggedWalletClient({ account: address, chain: celo, transport: custom(provider), attributionTag: TAG });
      if ((await wallet.getChainId()) !== celo.id) await wallet.switchChain({ id: celo.id });
      const hash = await wallet.writeContract({ address: CNGN, abi, functionName: "transfer", args: [getAddress(to), value], chain: celo, account: address });
      await pub.waitForTransactionReceipt({ hash });
      const decoded = await verifyTx({ client: pub, hash }).catch(() => null);
      setResult({ hash, tagged: !!TAG && !!decoded?.codes.includes(TAG) });
      setAmount("");
      await refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message.split("\n")[0] : String(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="space-y-3 rounded-3xl bg-paper/[0.06] p-4">
      <h2 className="font-mono text-[12px] uppercase tracking-wider opacity-70">Send to another wallet</h2>
      {bal ? (
        <p className="text-sm">
          <b className="font-display text-2xl">₦{Number(formatUnits(bal.cngn, bal.decimals)).toLocaleString("en-NG", { maximumFractionDigits: 2 })}</b> cNGN
          <span className="ml-2 opacity-60">· {Number(formatUnits(bal.celo, 18)).toFixed(4)} CELO for fees</span>
        </p>
      ) : (
        <p className="text-sm opacity-60">Checking balance…</p>
      )}
      <input className="dz-input w-full rounded-2xl px-3 py-2.5 font-mono text-sm text-ink" placeholder="0x… address to send to" value={to} onChange={(e) => setTo(e.target.value.trim())} />
      <input className="dz-input w-full rounded-2xl px-3 py-2.5 text-sm text-ink" placeholder="Amount in naira (leave empty to send all)" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} />
      <button className="dz-btn w-full py-3" disabled={busy || !bal} onClick={send}>
        {busy ? "Sending…" : "Send cNGN"}
      </button>
      {error && <p className="text-sm dz-err">{error}</p>}
      {result && (
        <p className="text-sm">
          Sent.{" "}
          <a className="underline underline-offset-4" href={`https://celoscan.io/tx/${result.hash}`} target="_blank" rel="noreferrer">
            View on Celoscan
          </a>{" "}
          · tag {result.tagged ? "OK" : "missing"}
        </p>
      )}
    </section>
  );
}
