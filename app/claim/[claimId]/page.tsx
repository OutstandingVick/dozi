import { Suspense } from "react";
import { ClaimClient } from "./ClaimClient";

export const metadata = { title: "Dozi · Claim your payment" };

export default function ClaimPage({ params }: { params: Promise<{ claimId: string }> }) {
  return (
    <Suspense fallback={<main className="mx-auto max-w-md px-4 py-10 font-mono text-sm">Loading claim…</main>}>
      <Claim params={params} />
    </Suspense>
  );
}

async function Claim({ params }: { params: Promise<{ claimId: string }> }) {
  const { claimId } = await params;
  return <ClaimClient claimId={claimId} />;
}
