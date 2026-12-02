"use client";

import { useState } from "react";
import { verifyTypedData, type Hex } from "viem";
import { MakerShell } from "@/components/maker/MakerShell";
import { useMaker } from "@/components/maker/useMaker";

const PROBE = {
  domain: { name: "Dozi sign-in check", version: "1", chainId: 42220 },
  types: { Check: [{ name: "message", type: "string" }] },
  primaryType: "Check",
  message: { message: "I can sign on Celo" },
} as const;

function Inner() {
  const m = useMaker();
  const [sig, setSig] = useState<{ sig: Hex; ok: boolean }>();
  if (!m.isConnected)
    return (
      <>
        <button className="rounded bg-black px-4 py-2 text-white disabled:opacity-50 dark:bg-white dark:text-black" disabled={m.loading} onClick={m.login}>
          {m.loading ? "Connecting…" : "Sign in with Google"}
        </button>
        {m.error && <p className="mt-3 text-red-600">{m.error}</p>}
      </>
    );
  return (
    <div className="space-y-3">
      <p>
        Celo address: <span className="break-all">{m.address}</span>
      </p>
      <button
        className="rounded border px-3 py-1"
        onClick={async () => {
          const s = await m.sign(PROBE);
          setSig({ sig: s, ok: await verifyTypedData({ address: m.address!, signature: s, ...PROBE }) });
        }}
      >
        Sign a test message
      </button>
      {sig && <p>Signature {sig.ok ? "✔ verifies for this address" : "✖ does not verify"}</p>}
      <button className="rounded border px-3 py-1" onClick={m.logout}>
        Sign out
      </button>
    </div>
  );
}

export default function LoginTest() {
  return (
    <main className="mx-auto w-full max-w-md px-4 py-10 font-mono text-sm">
      <h1 className="mb-6 text-xl font-bold">Google sign-in check</h1>
      <MakerShell>
        <Inner />
      </MakerShell>
    </main>
  );
}
