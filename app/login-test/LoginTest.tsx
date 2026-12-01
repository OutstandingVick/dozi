"use client";

import { useWeb3AuthConnect, useWeb3AuthDisconnect } from "@web3auth/modal/react";
import { AUTH_CONNECTION, WALLET_CONNECTORS } from "@web3auth/modal";
import { useChainId, useConnection, useSwitchChain } from "wagmi";

const CELO = 42220;

export default function LoginTest() {
  const { connectTo, loading, error } = useWeb3AuthConnect();
  const { disconnect } = useWeb3AuthDisconnect();
  const { address, isConnected } = useConnection();
  const chainId = useChainId();
  const { switchChain } = useSwitchChain();

  return (
    <main className="mx-auto max-w-md p-8 font-mono text-sm">
      <h1 className="mb-6 text-xl font-bold">Google sign-in wallet test</h1>
      {!process.env.NEXT_PUBLIC_WEB3AUTH_CLIENT_ID && (
        <p className="mb-4 text-red-600">Set NEXT_PUBLIC_WEB3AUTH_CLIENT_ID in .env.local</p>
      )}
      {!isConnected ? (
        <>
          <button
            className="rounded bg-black px-4 py-2 text-white disabled:opacity-50"
            disabled={loading}
            onClick={() => connectTo(WALLET_CONNECTORS.AUTH, { authConnection: AUTH_CONNECTION.GOOGLE })}
          >
            {loading ? "Connecting…" : "Sign in with Google"}
          </button>
          {error ? <p className="mt-4 text-red-600">{String(error)}</p> : null}
        </>
      ) : (
        <div className="space-y-2">
          <p>Address: <span id="address">{address}</span></p>
          <p>
            Chain: {chainId} {chainId === CELO ? "✅ Celo mainnet" : "⚠️ not Celo"}
          </p>
          {chainId !== CELO && (
            <button className="rounded border px-3 py-1" onClick={() => switchChain({ chainId: CELO })}>
              Switch to Celo
            </button>
          )}
          <button className="rounded border px-3 py-1" onClick={() => disconnect()}>Log out</button>
        </div>
      )}
    </main>
  );
}
