"use client";

import { IconCheck } from "@tabler/icons-react";
import { useEffect, useRef, useState } from "react";

const STEPS = [
  { key: "Paid", text: "A customer abroad pays your invoice in USD₮ on Celo. Dozi spots the exact amount and knows which order it is." },
  { key: "Checked", text: "Cost sheet, payee list, duplicate order, exchange rate. Every guard runs before a cent moves. Anything odd waits for you." },
  { key: "Converted", text: "Exactly enough USD₮ becomes naira (cNGN) on Textile FX, at a live rate, and is locked for each supplier on-chain." },
  { key: "Claimed", text: "The supplier taps a link, signs in with Google and claims. No app, no crypto, no gas: Dozi's relayer pays the fee." },
] as const;

function Screen({ step }: { step: number }) {
  return (
    <div className="flex h-full flex-col p-4 font-mono text-[11px] text-ink">
      <div className="flex justify-between text-ink/50">
        <span>dozi</span>
        <span>0{step + 1}/04</span>
      </div>
      {step === 0 && (
        <div className="mt-auto">
          <p className="text-ink/60">USD₮ received</p>
          <p className="font-display text-4xl font-bold">$1.02</p>
          <p className="mt-2 break-all text-ink/60">order inv_031a3f4b1ac8</p>
        </div>
      )}
      {step === 1 && (
        <ul className="mt-auto space-y-2">
          {["cost sheet", "payee allowlist", "not paid before", "rate 40 bps off"].map((g) => (
            <li key={g} className="flex items-center gap-2">
              <span className="grid h-4 w-4 place-items-center bg-blue text-paper"><IconCheck size={11} stroke={3} aria-hidden /></span>
              {g}
            </li>
          ))}
        </ul>
      )}
      {step === 2 && (
        <div className="mt-auto">
          <p className="text-ink/60">1.0068 USD₮ →</p>
          <p className="font-display text-4xl font-bold">₦1,460</p>
          <p className="mt-2 text-ink/60">@ 1,450.17 · Textile FX</p>
        </div>
      )}
      {step === 3 && (
        <div className="mt-auto">
          <p className="font-display text-2xl font-bold">Hi James</p>
          <p className="text-ink/60">Your share is here.</p>
          <p className="mt-3 w-full rounded-md bg-ink py-2 text-center text-lemon">Claim ₦1,460</p>
        </div>
      )}
    </div>
  );
}

/** A pinned phone whose screen walks through one real order as you scroll. */
export function PayoutStory() {
  const ref = useRef<HTMLElement>(null);
  const [step, setStep] = useState(0);

  useEffect(() => {
    const onScroll = () => {
      const el = ref.current;
      if (!el) return;
      const r = el.getBoundingClientRect();
      const p = Math.min(0.999, Math.max(0, -r.top / (r.height - window.innerHeight)));
      setStep(Math.floor(p * STEPS.length));
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <section ref={ref} className="relative h-[400vh] bg-ink text-paper" aria-label="How a payout works">
      <div className="sticky top-0 flex h-[100svh] flex-col overflow-hidden px-4 py-6 sm:px-10">
        <div className="flex items-start justify-between font-mono text-[11px] text-paper/60">
          <span className="flex items-center gap-2">
            <span className="h-1.5 w-1.5 bg-lemon" /> How it works
          </span>
          <ol className="space-y-1 text-right">
            {STEPS.map((s, i) => (
              <li key={s.key} className={i === step ? "text-lemon" : i < step ? "text-paper" : ""}>
                0{i + 1} {s.key} {i <= step ? "■" : "—"}
              </li>
            ))}
          </ol>
        </div>

        <div className="relative flex flex-1 items-center justify-center">
          <p className="absolute left-0 top-[6%] font-display text-5xl font-bold tracking-tight sm:text-8xl">Dollars</p>
          <p className="absolute bottom-[6%] right-0 font-display text-5xl font-bold tracking-tight text-lemon sm:text-8xl">Naira</p>

          <div className="relative z-10 h-[360px] w-[190px] rounded-[30px] border-[7px] border-paper bg-paper shadow-[10px_10px_0_0_var(--color-blue)] sm:h-[420px] sm:w-[220px]">
            <div className="mx-auto mt-1 h-1.5 w-14 rounded-full bg-ink/15" />
            <div className="mt-1 h-[calc(100%-14px)] overflow-hidden rounded-[22px] bg-lemon">
              <div key={step} className="h-full motion-safe:animate-[fadein_.4s_ease-out]">
                <Screen step={step} />
              </div>
            </div>
          </div>

          <p className="absolute left-0 top-1/2 hidden max-w-[260px] -translate-y-1/2 text-[15px] leading-snug text-paper/80 md:block">
            <span className="mb-2 flex items-center gap-2 font-mono text-[11px] text-lemon">
              <span className="h-1.5 w-1.5 bg-lemon" /> 0{step + 1} {STEPS[step].key}
            </span>
            {STEPS[step].text}
          </p>
        </div>
        <p className="mx-auto max-w-sm text-center text-[14px] leading-snug text-paper/80 md:hidden">{STEPS[step].text}</p>
      </div>
    </section>
  );
}
