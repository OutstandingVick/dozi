"use client";

import { useState, type ReactNode } from "react";
import { Web3AuthProvider, type Web3AuthContextConfig } from "@web3auth/modal/react";
import { WagmiProvider } from "@web3auth/modal/react/wagmi";
import { WEB3AUTH_NETWORK } from "@web3auth/modal";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

const config: Web3AuthContextConfig = {
  web3AuthOptions: {
    clientId: process.env.NEXT_PUBLIC_WEB3AUTH_CLIENT_ID ?? "",
    // Devnet allows http://localhost; switch to SAPPHIRE_MAINNET for production.
    web3AuthNetwork:
      process.env.NEXT_PUBLIC_WEB3AUTH_NETWORK === "mainnet"
        ? WEB3AUTH_NETWORK.SAPPHIRE_MAINNET
        : WEB3AUTH_NETWORK.SAPPHIRE_DEVNET,
  },
};

export function Providers({ children }: { children: ReactNode }) {
  const [queryClient] = useState(() => new QueryClient());
  return (
    <Web3AuthProvider config={config}>
      <QueryClientProvider client={queryClient}>
        <WagmiProvider>{children}</WagmiProvider>
      </QueryClientProvider>
    </Web3AuthProvider>
  );
}
