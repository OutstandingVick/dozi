import { SiteFooter } from "@/components/landing/footer/SiteFooter";
import { NavBar } from "@/components/ui/NavBar";
import Link from "next/link";
import { BootIntro } from "@/components/landing/BootIntro";
import { ClaimCard } from "@/components/landing/ClaimCard";
import { PayoutStory } from "@/components/landing/PayoutStory";
import { Reveal } from "@/components/landing/Reveal";

// Tailor at work, by an Unsplash photographer (free Unsplash licence).
// Maker at her sewing machine, by an Unsplash photographer (free Unsplash licence).
const MAKER_PHOTO = "https://images.unsplash.com/photo-1742485246496-49f63a4a04b8?w=2000&q=70&auto=format";
const TAILOR_PHOTO = "https://images.unsplash.com/photo-1631628559428-f79ca90b9ef8?w=1800&q=70&auto=format";
const GITHUB = "https://github.com/OutstandingVick/dozi";
// A live public receipt (/r/<orderId>) once one exists on the hosted store; otherwise the Phase 1 mainnet receipt.
const RECEIPT = process.env.NEXT_PUBLIC_DEMO_RECEIPT ? `/r/${process.env.NEXT_PUBLIC_DEMO_RECEIPT}` : `${GITHUB}/blob/main/receipts/DOZI-P1-0001.json`;

const GUARANTEES = [
  ["Can't pay a stranger", "Your payee list lives on-chain. Dozi can only pay addresses you added; the contract rejects anything else."],
  ["Can't pay twice", "Every order can be paid once. A repeated order reverts on-chain."],
  ["Bounded and revocable", "With an Altana mandate, Dozi works within a daily cap, on approved contracts, until an expiry. Revoke it with one tap."],
  ["Checks before money moves", "Cost-sheet, duplicate-order and live exchange-rate guards run first. Anything odd is held for your approval, explained in plain English; you’re notified by email."],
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
      <div className="relative isolate overflow-hidden">
        {/* Duotone: grayscale maker photo multiplied into Dozi blue, ink fade behind the copy */}
        <div
          aria-hidden
          className="absolute inset-0 -z-20 bg-blue"
        />
        <div
          aria-hidden
          className="absolute inset-0 -z-10 bg-cover bg-[60%_35%] mix-blend-multiply grayscale contrast-125"
          style={{ backgroundImage: `url(${MAKER_PHOTO})` }}
        />
        <div aria-hidden className="absolute inset-0 -z-10 bg-gradient-to-t from-ink via-ink/70 to-ink/10 md:bg-gradient-to-r md:from-ink md:via-ink/60 md:to-ink/5" />
      <section className="relative mx-auto grid min-h-[100svh] w-full max-w-6xl items-center gap-8 px-4 pb-20 pt-10 sm:px-8 md:grid-cols-[1.2fr_1fr]">
        <div className="order-2 md:order-1">
          <h1 className="font-display text-[clamp(2rem,5.2vw,4.75rem)] leading-[1] tracking-tight">
            Dollars arrive.
            <br />
            <span className="mt-1 block font-accent text-lemon">Suppliers get naira.</span>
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
      </div>

      {/* Statement */}
      <section className="bg-paper text-ink">
        <div className="mx-auto grid w-full max-w-6xl gap-8 px-4 py-28 sm:px-8 md:grid-cols-[160px_1fr] md:py-40">
          <Label dark>The agent</Label>
          <Reveal
            text="One payment in. Every supplier paid. Dozi does the splitting, the converting and the paying, and only ever pays the people you chose, never a cent more."
            accent={["Every", "supplier", "paid", "you", "chose"]}
          />
        </div>
      </section>

      <PayoutStory />

      {/* Guarantees */}
      <section className="relative isolate overflow-hidden bg-blue text-paper">
        {/* Duotone: grayscale tailor photo, multiplied into Dozi blue, fading to ink */}
        <div
          aria-hidden
          className="absolute inset-0 -z-10 bg-cover bg-[70%_25%] mix-blend-multiply grayscale contrast-125"
          style={{ backgroundImage: `url(${TAILOR_PHOTO})` }}
        />
        <div aria-hidden className="absolute inset-0 -z-10 bg-gradient-to-b from-transparent via-blue/20 to-ink/85" />
        <div className="mx-auto w-full max-w-6xl px-4 py-24 sm:px-8">
          <Label>Guardrails</Label>
          <h2 className="mt-4 max-w-2xl font-display text-4xl font-bold leading-[1.05] tracking-tight sm:text-6xl">
            Built so it can&apos;t go wrong <span className="text-lemon">quietly.</span>
          </h2>
          <ol className="mt-14 grid gap-px sm:grid-cols-2 lg:grid-cols-3">
            {GUARANTEES.map(([title, body], i) => (
              <li key={title} className="bg-blue/55 p-6 outline outline-1 outline-paper/20 backdrop-blur-sm">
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

      <SiteFooter />
    </main>
  );
}
