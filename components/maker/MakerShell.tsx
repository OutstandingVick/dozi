"use client";

import dynamic from "next/dynamic";
import type { ReactNode } from "react";

// Web3Auth is browser-only: never render it on the server.
const Providers = dynamic(() => import("./MakerProviders"), { ssr: false, loading: () => <p className="text-neutral-500">Loading…</p> });

/** Wraps maker pages with the embedded-wallet providers, or explains what's missing. */
export function MakerShell({ children }: { children: ReactNode }) {
  if (!process.env.NEXT_PUBLIC_WEB3AUTH_CLIENT_ID) {
    return <p className="rounded border border-amber-500 p-3">Google sign-in isn&apos;t set up yet (NEXT_PUBLIC_WEB3AUTH_CLIENT_ID). Ask the seller.</p>;
  }
  return <Providers>{children}</Providers>;
}
