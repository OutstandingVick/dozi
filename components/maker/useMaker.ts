"use client";

import { useCallback } from "react";
import { useWeb3AuthConnect, useWeb3AuthDisconnect } from "@web3auth/modal/react";
import { AUTH_CONNECTION, WALLET_CONNECTORS } from "@web3auth/modal";
import { useChainId, useConnection, useSignTypedData, useSwitchChain } from "wagmi";
import type { Address, Hex, TypedDataDefinition } from "viem";

const CELO_ID = 42220;

/**
 * A maker's embedded wallet: Google sign-in, a Celo address, and typed-data signing.
 * Makers never send transactions; they only sign messages that Dozi's relayer submits.
 */
export function useMaker() {
  const { connectTo, loading, error } = useWeb3AuthConnect();
  const { disconnect } = useWeb3AuthDisconnect();
  const { address, isConnected } = useConnection();
  const chainId = useChainId();
  const { switchChainAsync } = useSwitchChain();
  const { signTypedDataAsync } = useSignTypedData();

  const login = useCallback(() => connectTo(WALLET_CONNECTORS.AUTH, { authConnection: AUTH_CONNECTION.GOOGLE }), [connectTo]);

  /** Sign EIP-712 data on Celo (the domain's chainId must match the wallet's chain). */
  const sign = useCallback(
    async (data: TypedDataDefinition): Promise<Hex> => {
      if (chainId !== CELO_ID) await switchChainAsync({ chainId: CELO_ID });
      return signTypedDataAsync(data as never);
    },
    [chainId, switchChainAsync, signTypedDataAsync],
  );

  return {
    address: address as Address | undefined,
    isConnected,
    loading,
    error: error ? String(error.message ?? error) : undefined,
    login,
    logout: () => disconnect(),
    sign,
  };
}
