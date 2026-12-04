"use client";

import { useState, type ReactNode } from "react";
import { Web3AuthProvider, type Web3AuthContextConfig } from "@web3auth/modal/react";
import { WagmiProvider } from "@web3auth/modal/react/wagmi";
import { CHAIN_NAMESPACES, WEB3AUTH_NETWORK } from "@web3auth/modal";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

/** Celo mainnet, set in code so makers never depend on dashboard chain settings. */
const CELO = {
  chainNamespace: CHAIN_NAMESPACES.EIP155,
  chainId: "0xa4ec",
  rpcTarget: "https://forno.celo.org",
  displayName: "Celo Mainnet",
  blockExplorerUrl: "https://celoscan.io",
  ticker: "CELO",
  tickerName: "Celo",
  logo: "https://cryptologos.cc/logos/celo-celo-logo.png",
};

const config: Web3AuthContextConfig = {
  web3AuthOptions: {
    clientId: process.env.NEXT_PUBLIC_WEB3AUTH_CLIENT_ID ?? "",
    // Sapphire Mainnet needs the site's domain allowlisted; Devnet allows http://localhost.
    web3AuthNetwork: process.env.NEXT_PUBLIC_WEB3AUTH_NETWORK === "devnet" ? WEB3AUTH_NETWORK.SAPPHIRE_DEVNET : WEB3AUTH_NETWORK.SAPPHIRE_MAINNET,
    chains: [CELO],
    defaultChainId: CELO.chainId,
    // Full-page redirect: mobile browsers often drop the popup's result and leave sign-in stuck.
    uiConfig: { uxMode: "redirect" },
  },
};

export default function MakerProviders({ children }: { children: ReactNode }) {
  const [queryClient] = useState(() => new QueryClient());
  return (
    <Web3AuthProvider config={config}>
      <QueryClientProvider client={queryClient}>
        <WagmiProvider>{children}</WagmiProvider>
      </QueryClientProvider>
    </Web3AuthProvider>
  );
}
