"use client";

import dynamic from "next/dynamic";

// Web3Auth is browser-only and needs a client ID, so never render it on the server.
const App = dynamic(
  async () => {
    const [{ Providers }, { default: LoginTest }] = await Promise.all([import("./providers"), import("./LoginTest")]);
    return function Wrapped() {
      return (
        <Providers>
          <LoginTest />
        </Providers>
      );
    };
  },
  { ssr: false },
);

export default function Page() {
  if (!process.env.NEXT_PUBLIC_WEB3AUTH_CLIENT_ID) {
    return (
      <main className="mx-auto max-w-md p-8 font-mono text-sm">
        <h1 className="mb-4 text-xl font-bold">Google sign-in wallet test</h1>
        <p>Set NEXT_PUBLIC_WEB3AUTH_CLIENT_ID in .env.local and restart the dev server.</p>
      </main>
    );
  }
  return <App />;
}
