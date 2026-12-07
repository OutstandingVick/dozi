"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";
import { IconMenu2, IconX } from "@tabler/icons-react";

/** Drop-down page menu for phones and tablets. Closes after you pick a page. */
export function NavMenu({ links }: { links: readonly { href: string; label: string }[] }) {
  const menu = useRef<HTMLDetailsElement>(null);
  const path = usePathname();
  useEffect(() => {
    if (menu.current) menu.current.open = false;
  }, [path]);
  return (
    <details ref={menu} className="group relative lg:hidden">
      <summary
        aria-label="Menu"
        className="grid h-11 w-11 cursor-pointer list-none place-items-center rounded-full border-2 border-ink transition hover:bg-lemon [&::-webkit-details-marker]:hidden"
      >
        <IconMenu2 size={19} stroke={2.2} className="group-open:hidden" aria-hidden />
        <IconX size={19} stroke={2.2} className="hidden group-open:block" aria-hidden />
      </summary>
      <ul className="absolute right-0 top-14 w-56 rounded-3xl bg-paper p-2 font-display text-[17px] text-ink shadow-[0_12px_40px_rgba(10,26,74,0.45)]">
        {links.map((l) => (
          <li key={l.href}>
            <Link
              href={l.href}
              aria-current={path === l.href ? "page" : undefined}
              className="block rounded-2xl px-4 py-3 hover:bg-lemon aria-[current=page]:bg-lemon"
              onClick={() => menu.current && (menu.current.open = false)}
            >
              {l.label}
            </Link>
          </li>
        ))}
      </ul>
    </details>
  );
}
