import { Suspense } from "react";
import { activeClaims } from "@/lib/dozi/deployments";
import { GaslessClaim } from "./GaslessClaim";
import { LegacyClaim } from "./LegacyClaim";

export const metadata = { title: "Dozi · Claim your payment" };

export default function ClaimPage({ params, searchParams }: { params: Promise<{ claimId: string }>; searchParams: Promise<{ v?: string }> }) {
  return (
    <main className="mx-auto w-full max-w-md px-4 py-10 text-[15px]">
      <Suspense fallback={<p>Loading your payment…</p>}>
        <Claim params={params} searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

async function Claim({ params, searchParams }: { params: Promise<{ claimId: string }>; searchParams: Promise<{ v?: string }> }) {
  const { claimId } = await params;
  const { v } = await searchParams;
  // v2 claims are gasless (Google sign-in + relayer). v1 claims (Phase 1-2, ?v=1) use a wallet with CELO.
  if (v === "1" || activeClaims().version === 1) return <LegacyClaim claimId={claimId} />;
  return <GaslessClaim claimId={claimId} />;
}
