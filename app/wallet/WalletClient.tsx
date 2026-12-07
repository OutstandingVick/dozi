"use client";

import { useState } from "react";
import { useWeb3Auth } from "@web3auth/modal/react";
import { MakerShell } from "@/components/maker/MakerShell";
import { useMaker } from "@/components/maker/useMaker";
import type { EIP1193Provider } from "viem";
import { SendTokens } from "./SendTokens";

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
      <button className="dz-btn w-full py-3" disabled={m.loading} onClick={m.login}>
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
      <p className="dz-muted">Your payment account</p>
      <p className="dz-mono">{m.address}</p>
      {m.address && <SendTokens address={m.address} provider={provider as EIP1193Provider | undefined} />}
      {!key ? (
        <button className="dz-btn-ghost w-full py-3" onClick={reveal}>Show private key</button>
      ) : (
        <div className="space-y-2">
          <p className="dz-err-box text-sm">Anyone with this key controls your money. Never share it or paste it into a website.</p>
          <p className="dz-mono">{key}</p>
          <button className="dz-btn-ghost w-full py-3" onClick={() => setKey(undefined)}>Hide</button>
        </div>
      )}
      {error && <p className="text-sm dz-err">{error}</p>}
      <button className="dz-link" onClick={m.logout}>Sign out</button>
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
