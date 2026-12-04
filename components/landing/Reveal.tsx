"use client";

import { useEffect, useRef, useState } from "react";

/** Words light up one by one as the block scrolls through the viewport. Words in `accent` turn lemon. */
export function Reveal({ text, accent = [] }: { text: string; accent?: string[] }) {
  const ref = useRef<HTMLParagraphElement>(null);
  const [progress, setProgress] = useState(0);
  const words = text.split(" ");

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setProgress(1);
      return;
    }
    const onScroll = () => {
      const r = el.getBoundingClientRect();
      const vh = window.innerHeight;
      setProgress(Math.min(1, Math.max(0, (vh * 0.85 - r.top) / (r.height + vh * 0.35))));
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
  }, []);

  return (
    <p ref={ref} className="font-display text-3xl font-medium leading-[1.15] tracking-tight sm:text-5xl">
      {words.map((w, i) => {
        const lit = i / words.length < progress;
        const isAccent = accent.includes(w.replace(/[.,]/g, ""));
        return (
          <span key={i} className={`transition-colors duration-300 ${lit ? (isAccent ? "text-blue" : "text-ink") : "text-ink/20"}`}>
            {w}{" "}
          </span>
        );
      })}
    </p>
  );
}
