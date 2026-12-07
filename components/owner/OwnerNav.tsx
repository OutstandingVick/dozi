"use client";

import { useEffect, useRef, useState } from "react";
import { IconAlertTriangle, IconListDetails, IconLock, IconPackage, IconShieldCheck, IconUsers, type Icon } from "@tabler/icons-react";

const ICONS: Record<string, Icon> = {
  held: IconAlertTriangle,
  orders: IconListDetails,
  products: IconPackage,
  suppliers: IconUsers,
  mandate: IconLock,
  payees: IconShieldCheck,
};

/** Section rail for the owner dashboard: pills on phones, a sticky column on desktop. Highlights the section in view. */
export function OwnerNav({ items, alert }: { items: readonly (readonly [string, string])[]; alert?: string }) {
  const [active, setActive] = useState<string>(items[0]?.[0] ?? "");

  const rail = useRef<HTMLElement>(null);
  // Keep the highlighted pill visible in the sideways-scrolling row on phones.
  useEffect(() => {
    const nav = rail.current;
    const pill = nav?.querySelector<HTMLElement>('[aria-current="true"]');
    if (nav && pill) nav.scrollTo({ left: pill.offsetLeft - nav.clientWidth / 2 + pill.clientWidth / 2, behavior: "smooth" });
  }, [active]);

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
    <nav ref={rail} aria-label="Dashboard sections" className="relative -mx-4 mt-4 overflow-x-auto px-4 [scrollbar-width:none] sm:-mx-6 sm:px-6">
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
                {(() => {
                  const I = ICONS[id] ?? IconListDetails;
                  return <I size={16} stroke={2} aria-hidden />;
                })()}
                {label}
              </a>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
