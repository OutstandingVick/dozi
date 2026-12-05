"use client";

import { useEffect, useState } from "react";

const KEY = "dozi.boot.seen";

/** A short "installer" intro, shown once per session. Skipped for reduced motion. */
export function BootIntro() {
  const [show, setShow] = useState(true);
  const [leaving, setLeaving] = useState(false);

  useEffect(() => {
    let seen = false;
    try {
      seen = sessionStorage.getItem(KEY) === "1";
    } catch {}
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (seen || reduce) {
      // Returning visitors and reduced-motion users go straight to the page.
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setShow(false);
      return;
    }
    const markSeen = () => {
      try {
        sessionStorage.setItem(KEY, "1");
      } catch {}
    };
    const t1 = setTimeout(() => {
      markSeen();
      setLeaving(true);
    }, 2600);
    const t2 = setTimeout(() => setShow(false), 3100);
    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
    };
  }, []);

  if (!show) return null;
  const skip = () => {
    try {
      sessionStorage.setItem(KEY, "1");
    } catch {}
    setLeaving(true);
    setTimeout(() => setShow(false), 300);
  };

  return (
    <div
      className={`fixed inset-0 z-50 flex flex-col bg-ink-2 font-mono text-[12px] text-paper transition-opacity duration-500 ${leaving ? "opacity-0" : "opacity-100"}`}
      aria-hidden
    >
      <div className="flex items-center gap-5 border-b border-paper/20 px-4 py-2">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/logo.svg" alt="" width={20} height={20} className="inline-block" />
        <span>Dozi</span>
        <span className="hidden sm:inline">File</span>
        <span className="hidden sm:inline">Payouts</span>
        <span className="hidden sm:inline">Special</span>
        <span className="ml-auto">₦ / USD₮</span>
      </div>
      <div className="flex flex-1 items-center justify-center px-4">
        <div className="w-full max-w-md border border-paper bg-ink p-5 shadow-[6px_6px_0_0_var(--color-lemon)]">
          <div className="flex justify-between text-paper/70">
            <span>Dozi Installer</span>
            <span>Celo · 42220</span>
          </div>
          <p className="mt-16 font-display text-xl font-bold">Installing naira rails</p>
          <div className="mt-3 h-3 border border-paper">
            <div className="h-full origin-left animate-[boot_2.4s_ease-out_forwards] bg-lemon" />
          </div>
          <div className="mt-2 flex justify-between gap-3 text-paper/70">
            <span>Time remaining: 4 minutes</span>
            <span className="text-right">Please do not close your wallet</span>
          </div>
        </div>
      </div>
      <button className="absolute bottom-5 right-5 border border-paper px-3 py-1.5 hover:bg-paper hover:text-ink" onClick={skip}>
        Skip
      </button>
    </div>
  );
}
