"use client";

import { useState } from "react";
import { useWeb3Auth } from "@web3auth/modal/react";
import { MakerShell } from "@/components/maker/MakerShell";
import { useMaker } from "@/components/maker/useMaker";

/**
 * A maker's own wallet page. The private key is fetched from the embedded wallet
 * in this browser only, shown on tap, and never sent to Dozi's server.
 */
function Wallet() {
  const m = useMaker();
  const { web3Auth } = useWeb3Auth();
  const provider = web3Auth?.connection?.ethereumProvider;
  const [key, setKey] = useState<string>();
  const [error, setError] = useState<string>();

  if (!m.isConnected)
    return (
      <button className="w-full rounded-lg bg-black px-4 py-3 text-white disabled:opacity-50 dark:bg-white dark:text-black" disabled={m.loading} onClick={m.login}>
        {m.loading ? "Opening Google…" : "Sign in with Google"}
      </button>
    );

  async function reveal() {
    setError(undefined);
    try {
      if (!provider) throw new Error("Wallet not ready. Sign out and sign in again.");
      let k: string | undefined;
      try {
        k = (await provider.request({ method: "private_key" })) as string | undefined;
      } catch {
        k = (await provider.request({ method: "eth_private_key" })) as string | undefined;
      }
      if (!k) throw new Error("No key returned. Sign out and sign in again after turning on key export.");
      setKey(k.startsWith("0x") ? k : `0x${k}`);
    } catch (e) {
      setError(`Couldn't export the key: ${e instanceof Error ? e.message : String(e)}`);
    }
  }

  return (
    <div className="space-y-4">
      <p className="text-neutral-500">Your payment account</p>
      <p className="break-all rounded-lg bg-neutral-100 p-3 font-mono text-sm dark:bg-neutral-900">{m.address}</p>
      {!key ? (
        <button className="w-full rounded-lg border px-4 py-3" onClick={reveal}>Show private key</button>
      ) : (
        <div className="space-y-2">
          <p className="rounded-lg border border-red-500 p-3 text-sm text-red-600">Anyone with this key controls your money. Never share it or paste it into a website.</p>
          <p className="break-all rounded-lg bg-neutral-100 p-3 font-mono text-sm dark:bg-neutral-900">{key}</p>
          <button className="w-full rounded-lg border px-4 py-3" onClick={() => setKey(undefined)}>Hide</button>
        </div>
      )}
      {error && <p className="text-sm text-red-600">{error}</p>}
      <button className="underline" onClick={m.logout}>Sign out</button>
    </div>
  );
}

export function WalletClient() {
  return (
    <MakerShell>
      <Wallet />
    </MakerShell>
  );
}
