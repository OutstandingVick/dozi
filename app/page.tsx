import Link from "next/link";

const GITHUB = "https://github.com/OutstandingVick/dozi";
// A live public receipt (/r/<orderId>) once one exists on the hosted store; otherwise the Phase 1 mainnet receipt.
const RECEIPT = process.env.NEXT_PUBLIC_DEMO_RECEIPT ? `/r/${process.env.NEXT_PUBLIC_DEMO_RECEIPT}` : `${GITHUB}/blob/main/receipts/DOZI-P1-0001.json`;

const STEPS = [
  ["A customer abroad pays", "They pay your Dozi invoice in USD₮ on Celo, from any wallet. Dozi spots the payment by itself."],
  ["Dozi checks everything", "Amounts match your cost sheet, every maker is on your list, the rate is fair, and nothing in the order note sneaks in a new payee. Anything odd waits for you."],
  ["It converts at a live rate", "Exactly enough USD₮ becomes naira (cNGN) on Textile FX, at the market rate, in one transaction."],
  ["Makers tap a link and get paid", "Your tailor, supplier and rider each get a WhatsApp link. They sign in with Google and claim their naira. No app, no crypto, no fees."],
] as const;

const GUARANTEES = [
  ["Can't pay a stranger", "Your payee list lives on-chain. Dozi can only ever pay addresses you added; anything else is rejected by the contract itself."],
  ["Can't pay twice", "Every order can be paid once. A repeated order reverts on-chain."],
  ["Bounded and revocable", "With an Altana mandate, Dozi works within a daily cap, only on approved contracts, until an expiry. Revoke it with one tap."],
  ["Checks before money moves", "Cost-sheet, duplicate-order and exchange-rate guards run first. Suspicious notes are held for you, explained in plain English."],
  ["Every step on the record", "Each payout has a public receipt with every transaction, each carrying Dozi's on-chain attribution tag."],
] as const;

export default function Home() {
  return (
    <main className="mx-auto w-full max-w-3xl px-5 py-12 text-[16px] leading-relaxed sm:py-20">
      <p className="text-sm font-semibold tracking-wide text-green-700">DOZI · PAYOUT AGENT FOR NIGERIAN BRANDS</p>
      <h1 className="mt-3 text-4xl font-bold leading-tight sm:text-5xl">When you sell abroad, your makers get paid in naira in minutes.</h1>
      <p className="mt-5 text-lg text-neutral-600 dark:text-neutral-300">
        Dozi takes your international dollar payments, splits them by each product&apos;s cost sheet, converts to naira, and pays your tailor, supplier and rider directly.
        You stay in control of who can be paid, and how much.
      </p>
      <div className="mt-8 flex flex-wrap gap-3">
        <a className="rounded-full bg-black px-5 py-3 text-white dark:bg-white dark:text-black" href={RECEIPT}>
          See a live receipt
        </a>
        <Link className="rounded-full border px-5 py-3" href="/owner">
          Owner dashboard
        </Link>
        <a className="rounded-full border px-5 py-3" href={GITHUB}>
          GitHub
        </a>
      </div>

      <section className="mt-16">
        <h2 className="text-2xl font-bold">How it works</h2>
        <ol className="mt-6 grid gap-4 sm:grid-cols-2">
          {STEPS.map(([title, body], i) => (
            <li key={title} className="rounded-2xl border p-5">
              <p className="text-sm font-semibold text-green-700">Step {i + 1}</p>
              <p className="mt-1 font-bold">{title}</p>
              <p className="mt-1 text-neutral-600 dark:text-neutral-300">{body}</p>
            </li>
          ))}
        </ol>
      </section>

      <section className="mt-16">
        <h2 className="text-2xl font-bold">Built so it can&apos;t go wrong quietly</h2>
        <ul className="mt-6 space-y-4">
          {GUARANTEES.map(([title, body]) => (
            <li key={title} className="flex gap-3">
              <span aria-hidden className="mt-1 text-green-700">✔</span>
              <span>
                <b>{title}.</b> <span className="text-neutral-600 dark:text-neutral-300">{body}</span>
              </span>
            </li>
          ))}
        </ul>
      </section>

      <footer className="mt-20 border-t pt-6 text-sm text-neutral-500">
        Live on Celo mainnet · ERC-8004 agent{" "}
        <a className="underline" href="https://8004scan.io/agents/celo/10200">
          #10200
        </a>{" "}
        ·{" "}
        <a className="underline" href="/agent.json">
          agent card
        </a>{" "}
        ·{" "}
        <a className="underline" href={GITHUB}>
          source
        </a>
      </footer>
    </main>
  );
}
