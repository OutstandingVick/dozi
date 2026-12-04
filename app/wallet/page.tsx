import { WalletClient } from "./WalletClient";

export const metadata = { title: "Dozi · My wallet", description: "Your Dozi payment account." };

export default function WalletPage() {
  return (
    <main className="mx-auto w-full max-w-md px-4 py-10 text-[15px]">
      <WalletClient />
    </main>
  );
}
