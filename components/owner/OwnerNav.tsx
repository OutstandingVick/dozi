"use client";

import { useEffect, useState } from "react";

const ICONS: Record<string, string> = {
  held: "M12 9v4m0 4h.01M10.3 3.9L2.4 18a2 2 0 001.7 3h15.8a2 2 0 001.7-3L13.7 3.9a2 2 0 00-3.4 0z",
  orders: "M5 6h14M5 12h14M5 18h9",
  products: "M4 8l8-4 8 4-8 4zm0 0v8l8 4 8-4V8",
  suppliers: "M8 11a3 3 0 100-6 3 3 0 000 6zm8 0a3 3 0 100-6 3 3 0 000 6zM3 20c0-3 2.5-5 5-5s5 2 5 5m-1-5c1-.6 2.4-1 4-1 2.5 0 5 2 5 5",
  mandate: "M7 11V7a5 5 0 0110 0v4M5 11h14v10H5z",
  payees: "M9 12l2 2 4-4M12 3l8 4v5c0 5-3.5 8-8 9-4.5-1-8-4-8-9V7z",
};

/** Section rail for the owner dashboard: pills on phones, a sticky column on desktop. Highlights the section in view. */
export function OwnerNav({ items, alert }: { items: readonly (readonly [string, string])[]; alert?: string }) {
  const [active, setActive] = useState<string>(items[0]?.[0] ?? "");

  useEffect(() => {
    const els = items.map(([id]) => document.getElementById(id)).filter((e): e is HTMLElement => !!e);
    const io = new IntersectionObserver(
      (entries) => {
        const seen = entries.filter((e) => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)[0];
        if (seen) setActive(seen.target.id);
      },
      { rootMargin: "-30% 0px -60% 0px" },
    );
    els.forEach((e) => io.observe(e));
    return () => io.disconnect();
  }, [items]);

  return (
    <nav aria-label="Dashboard sections" className="-mx-4 mt-4 overflow-x-auto px-4 sm:-mx-6 sm:px-6">
      <ul className="flex gap-2 pb-1">
        {items.map(([id, label]) => {
          const on = active === id;
          const warn = id === alert;
          return (
            <li key={id} className="shrink-0">
              <a
                href={`#${id}`}
                aria-current={on ? "true" : undefined}
                className={`flex items-center gap-2 rounded-full px-4 py-2 text-[14px] font-medium transition ${
                  on ? "bg-lemon text-ink" : warn ? "bg-[#ffb020] text-ink" : "bg-paper/[0.06] text-paper/80 hover:bg-paper/10 hover:text-paper"
                }`}
              >
                <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                  <path d={ICONS[id] ?? ICONS.orders} />
                </svg>
                {label}
              </a>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
