import { WalletClient } from "./WalletClient";
import { Frame } from "@/components/ui/Frame";

export const metadata = { title: "Dozi · My wallet", description: "Your Dozi payment account." };

export default function WalletPage() {
  return (
    <Frame section="Wallet" fig="Fig. 05 · Your account">
      <WalletClient />
    </Frame>
  );
}
