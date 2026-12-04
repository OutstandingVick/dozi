import { Suspense } from "react";
import { Frame } from "@/components/ui/Frame";
import { JoinClient } from "./JoinClient";

export const metadata = { title: "Dozi · Join", description: "Get paid in naira for your work." };

export default function JoinPage({ params }: { params: Promise<{ inviteId: string }> }) {
  return (
    <Frame section="Join" fig="Fig. 02 · Payout invite" wide="xl">
      <Suspense fallback={<p>Loading…</p>}>
        <Join params={params} />
      </Suspense>
    </Frame>
  );
}

async function Join({ params }: { params: Promise<{ inviteId: string }> }) {
  return <JoinClient inviteId={(await params).inviteId} />;
}
