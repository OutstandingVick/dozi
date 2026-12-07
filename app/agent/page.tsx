import { IconArrowRight, IconArrowUpRight, IconCircleCheck, IconCircleX } from "@tabler/icons-react";
import Link from "next/link";
import card from "@/public/agent.json";
import { Bento, BentoGrid } from "@/components/app/Bento";
import { NavBar } from "@/components/ui/NavBar";
import { ADDRESSES } from "@/lib/dozi/config";

export const metadata = { title: "Dozi · Agent card", description: "Dozi's ERC-8004 on-chain identity: who the agent is and what it may do." };

const reg = card.registrations[0];
const CAN = [
  "Watch the shop's wallet for exact USD₮ payments",
  "Check each customer note for injected instructions",
  "Quote and convert USD₮ to cNGN on Textile FX",
  "Create claims for allowlisted suppliers only",
  "Tag every transaction with the Dozi attribution code",
];
const CANNOT = [
  "Pay anyone the owner hasn't allowlisted on DoziClaims",
  "Accept a rate worse than the live market by more than the limit",
  "Release an order it held; only the owner wallet can",
  "Spend past the Altana mandate's daily cap or expiry",
  "Let the language model move money",
];

export default function AgentPage() {
  return (
    <div className="min-h-[100svh] bg-ink pb-16 text-paper">
      <div className="pb-6">
        <NavBar />
      </div>
      <main className="mx-auto w-full max-w-6xl px-4 sm:px-6">
        <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="dz-label">ERC-8004 · Agent #{reg.agentId}</p>
            <h1 className="dz-title mt-2 text-3xl sm:text-5xl">Meet {card.name}, the payout agent</h1>
          </div>
          <a href="/agent.json" className="dz-btn-ghost rounded-full">
            View raw JSON <IconArrowUpRight size={15} className="inline-block align-[-2px]" aria-hidden />
          </a>
        </div>
        <BentoGrid>
          <Bento tone="lemon" span={4} rows={2} title="Who it is">
            <div className="flex flex-1 flex-col gap-5 sm:flex-row sm:items-center">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/logo.svg" alt="Dozi mascot" width={120} height={120} className="dz-peek shrink-0" />
              <p className="text-lg leading-snug">{card.description}</p>
            </div>
          </Bento>
          <Bento tone="blue" span={2} title="Identity">
            <p className="font-display text-4xl font-bold leading-none sm:text-5xl">#{reg.agentId}</p>
            <p className="mt-2 text-sm opacity-80">on Celo&apos;s ERC-8004 identity registry</p>
            <a href={`https://celoscan.io/address/${ADDRESSES.identityRegistry}`} target="_blank" rel="noreferrer" className="mt-auto pt-3 text-sm underline underline-offset-4">
              Registry on Celoscan <IconArrowUpRight size={15} className="inline-block align-[-2px]" aria-hidden />
            </a>
          </Bento>
          <Bento tone="paper" span={2} title="Status">
            <p className="flex items-center gap-2 font-display text-3xl font-bold">
              <span className={`h-3 w-3 rounded-full ${card.active ? "bg-[#1fbf6b]" : "bg-[#ff8f8f]"}`} />
              {card.active ? "Active" : "Inactive"}
            </p>
            <ul className="mt-3 space-y-1 text-sm">
              <li>Trust model: {card.supportedTrust.join(", ")}</li>
              <li>x402 payments: {card.x402Support ? "yes" : "no"}</li>
              <li>Chain: Celo mainnet (42220)</li>
            </ul>
          </Bento>
          <Bento span={3} title="What it does">
            <ul className="space-y-2 text-sm">
              {CAN.map((c) => (
                <li key={c} className="flex gap-2">
                  <IconCircleCheck size={18} stroke={2} className="mt-px shrink-0 text-lemon" aria-hidden />
                  {c}
                </li>
              ))}
            </ul>
          </Bento>
          <Bento span={3} title="What it can't do">
            <ul className="space-y-2 text-sm">
              {CANNOT.map((c) => (
                <li key={c} className="flex gap-2">
                  <IconCircleX size={18} stroke={2} className="mt-px shrink-0 text-[#ff8f8f]" aria-hidden />
                  {c}
                </li>
              ))}
            </ul>
          </Bento>
          <Bento tone="blue" span={3} title="Services">
            <ul className="space-y-2 text-sm">
              {card.services.map((s) => (
                <li key={s.name} className="flex justify-between gap-3">
                  <span className="font-mono">{s.name}</span>
                  <a href={s.endpoint} className="underline underline-offset-4">
                    {s.endpoint.replace("https://", "")}
                  </a>
                </li>
              ))}
            </ul>
          </Bento>
          <Bento span={3} title="Registration">
            <p className="break-all font-mono text-[12px] opacity-80">{reg.agentRegistry}</p>
            <p className="mt-3 text-sm opacity-80">
              The registry stores this card&apos;s URL, so the card can be updated without a new transaction.
            </p>
            <Link href="/docs/security" className="mt-auto pt-3 text-sm underline underline-offset-4">
              How Dozi stays safe <IconArrowRight size={15} className="inline-block align-[-2px]" aria-hidden />
            </Link>
          </Bento>
        </BentoGrid>
      </main>
    </div>
  );
}
