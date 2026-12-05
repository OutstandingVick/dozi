import { NavBar } from "@/components/ui/NavBar";
import Link from "next/link";
import { BootIntro } from "@/components/landing/BootIntro";
import { ClaimCard } from "@/components/landing/ClaimCard";
import { PayoutStory } from "@/components/landing/PayoutStory";
import { Reveal } from "@/components/landing/Reveal";

const GITHUB = "https://github.com/OutstandingVick/dozi";
// A live public receipt (/r/<orderId>) once one exists on the hosted store; otherwise the Phase 1 mainnet receipt.
const RECEIPT = process.env.NEXT_PUBLIC_DEMO_RECEIPT ? `/r/${process.env.NEXT_PUBLIC_DEMO_RECEIPT}` : `${GITHUB}/blob/main/receipts/DOZI-P1-0001.json`;

const GUARANTEES = [
  ["Can't pay a stranger", "Your payee list lives on-chain. Dozi can only pay addresses you added; the contract rejects anything else."],
  ["Can't pay twice", "Every order can be paid once. A repeated order reverts on-chain."],
  ["Bounded and revocable", "With an Altana mandate, Dozi works within a daily cap, on approved contracts, until an expiry. Revoke it with one tap."],
  ["Checks before money moves", "Cost-sheet, duplicate-order and exchange-rate guards run first. Suspicious order notes wait for you, explained in plain English."],
  ["Every step on the record", "Each payout has a public receipt, and every transaction carries Dozi's on-chain attribution tag."],
] as const;

function Label({ children, dark = false }: { children: React.ReactNode; dark?: boolean }) {
  return (
    <p className={`flex items-center gap-2 font-mono text-[11px] ${dark ? "text-ink/60" : "text-paper/60"}`}>
      <span className={`h-1.5 w-1.5 ${dark ? "bg-blue" : "bg-lemon"}`} /> {children}
    </p>
  );
}

export default function Home() {
  return (
    <main className="w-full bg-ink text-paper">
      <BootIntro />
      <NavBar />

      {/* Hero */}
      <section className="relative mx-auto grid min-h-[100svh] w-full max-w-6xl items-center gap-8 px-4 pb-20 pt-10 sm:px-8 md:grid-cols-[1.2fr_1fr]">
        <div className="order-2 md:order-1">
          <h1 className="font-display text-[clamp(2.75rem,8vw,6.5rem)] font-bold leading-[0.95] tracking-tight">
            Dollars arrive.
            <br />
            <span className="block text-lemon md:pl-[0.6em]">Makers get naira.</span>
          </h1>
          <div className="mt-8 max-w-sm space-y-4 sm:ml-auto md:ml-0">
            <p className="text-[15px] leading-snug text-paper/80">
              Dozi is a payout agent for Nigerian brands that sell abroad. It splits every USD₮ payment by your cost sheet, converts to naira, and pays your tailor, supplier and rider.
            </p>
            <div className="flex flex-col gap-2 sm:flex-row">
              <a href={RECEIPT} className="flex items-center justify-between gap-6 bg-lemon px-4 py-3 text-[14px] font-medium text-ink hover:bg-paper">
                See a live receipt <span aria-hidden>↗</span>
              </a>
              <Link href="/owner" className="border border-paper/40 px-4 py-3 text-[14px] hover:border-paper">
                Owner dashboard
              </Link>
            </div>
          </div>
        </div>
        <div className="order-1 md:order-2">
          <ClaimCard />
        </div>
        <div className="absolute inset-x-4 bottom-5 flex justify-between border-t border-paper/15 pt-3 font-mono text-[11px] text-paper/50 sm:inset-x-8">
          <span>Fig. 01 · Payouts in naira</span>
          <span>Celo mainnet</span>
        </div>
      </section>

      {/* Statement */}
      <section className="bg-paper text-ink">
        <div className="mx-auto grid w-full max-w-6xl gap-8 px-4 py-28 sm:px-8 md:grid-cols-[160px_1fr] md:py-40">
          <Label dark>The agent</Label>
          <Reveal
            text="One payment in. Every maker paid. Dozi does the splitting, the converting and the paying, and only ever pays the people you chose, never a cent more."
            accent={["Every", "maker", "paid", "you", "chose"]}
          />
        </div>
      </section>

      <PayoutStory />

      {/* Guarantees */}
      <section className="bg-blue text-paper">
        <div className="mx-auto w-full max-w-6xl px-4 py-24 sm:px-8">
          <Label>Guardrails</Label>
          <h2 className="mt-4 max-w-2xl font-display text-4xl font-bold leading-[1.05] tracking-tight sm:text-6xl">
            Built so it can&apos;t go wrong <span className="text-lemon">quietly.</span>
          </h2>
          <ol className="mt-14 grid gap-px bg-paper/25 sm:grid-cols-2 lg:grid-cols-3">
            {GUARANTEES.map(([title, body], i) => (
              <li key={title} className="bg-blue p-6">
                <p className="font-mono text-[11px] text-lemon">0{i + 1}</p>
                <p className="mt-3 font-display text-xl font-bold">{title}</p>
                <p className="mt-2 text-[15px] leading-snug text-paper/80">{body}</p>
              </li>
            ))}
            <li className="flex flex-col justify-between bg-lemon p-6 text-ink">
              <p className="font-mono text-[11px]">Try it</p>
              <Link href="/owner" className="mt-6 font-display text-xl font-bold underline-offset-4 hover:underline">
                Open the owner dashboard ↗
              </Link>
            </li>
          </ol>
        </div>
      </section>

      <footer className="mx-auto flex w-full max-w-6xl flex-wrap justify-between gap-3 px-4 py-6 font-mono text-[11px] text-paper/50 sm:px-8">
        <span>Dozi · Since 2026</span>
        <span>
          ERC-8004 agent{" "}
          <a className="underline hover:text-lemon" href="https://8004scan.io/agents/celo/10200">#10200</a> ·{" "}
          <a className="underline hover:text-lemon" href="/agent.json">agent card</a> ·{" "}
          <a className="underline hover:text-lemon" href={GITHUB}>source</a>
        </span>
      </footer>
    </main>
  );
}
