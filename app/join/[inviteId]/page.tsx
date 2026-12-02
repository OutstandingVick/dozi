import { Suspense } from "react";
import { JoinClient } from "./JoinClient";

export const metadata = { title: "Dozi · Join", description: "Get paid in naira for your work." };

export default function JoinPage({ params }: { params: Promise<{ inviteId: string }> }) {
  return (
    <main className="mx-auto w-full max-w-md px-4 py-10 text-[15px]">
      <Suspense fallback={<p>Loading…</p>}>
        <Join params={params} />
      </Suspense>
    </main>
  );
}

async function Join({ params }: { params: Promise<{ inviteId: string }> }) {
  return <JoinClient inviteId={(await params).inviteId} />;
}
