"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";
import { IconActivity, IconArrowUpRight, IconChartLine, IconLayoutDashboard, IconListDetails, IconPackage, IconPlus, IconUsers } from "@tabler/icons-react";

export const APP_NAV = [
  { href: "/app", label: "Overview", icon: IconLayoutDashboard },
  { href: "/app/checkout", label: "New order", icon: IconPlus },
  { href: "/app/orders", label: "Orders", icon: IconListDetails },
  { href: "/app/products", label: "Products", icon: IconPackage },
  { href: "/app/suppliers", label: "Suppliers", icon: IconUsers },
  { href: "/app/rates", label: "Rates", icon: IconChartLine },
  { href: "/app/status", label: "Status", icon: IconActivity },
] as const;

export const isActive = (path: string, href: string) => (href === "/app" ? path === "/app" : path.startsWith(href));

/** Left rail on desktop, scrollable pill row on phones. */
export function Sidebar() {
  const path = usePathname() ?? "/app";
  const list = useRef<HTMLUListElement>(null);
  // On phones the row scrolls sideways: keep the current page's pill in view.
  useEffect(() => {
    list.current?.querySelector<HTMLElement>('[aria-current="page"]')?.scrollIntoView({ block: "nearest", inline: "center" });
  }, [path]);
  return (
    <nav aria-label="App" className="lg:w-56 lg:shrink-0">
      <ul ref={list} className="-mx-4 flex snap-x gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none] sm:-mx-6 sm:px-6 lg:sticky lg:mx-0 lg:px-0 lg:top-6 lg:flex-col lg:overflow-visible">
        {APP_NAV.map((n) => {
          const on = isActive(path, n.href);
          return (
            <li key={n.href} className="shrink-0 snap-start">
              <Link
                href={n.href}
                aria-current={on ? "page" : undefined}
                className={`flex items-center gap-3 rounded-full px-4 py-2.5 text-[15px] font-medium transition ${
                  on ? "bg-lemon text-ink" : "text-paper/80 hover:bg-paper/10 hover:text-paper"
                }`}
              >
                <n.icon size={18} stroke={2} aria-hidden />
                {n.label}
              </Link>
            </li>
          );
        })}
        <li className="mt-4 hidden border-t border-paper/10 pt-4 lg:block">
          <Link href="/owner" className="flex items-center gap-3 rounded-full px-4 py-2 text-sm text-paper/60 hover:text-lemon">
            Owner console <IconArrowUpRight size={15} className="inline-block align-[-2px]" aria-hidden />
          </Link>
          <Link href="/docs" className="flex items-center gap-3 rounded-full px-4 py-2 text-sm text-paper/60 hover:text-lemon">
            Docs <IconArrowUpRight size={15} className="inline-block align-[-2px]" aria-hidden />
          </Link>
        </li>
      </ul>
    </nav>
  );
}
