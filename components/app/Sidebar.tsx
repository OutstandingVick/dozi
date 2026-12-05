"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

export const APP_NAV = [
  { href: "/app", label: "Overview", icon: "M4 13h6V4H4zm10 7h6v-9h-6zM4 20h6v-4H4zm10-11h6V4h-6z" },
  { href: "/app/checkout", label: "New order", icon: "M12 5v14M5 12h14" },
  { href: "/app/orders", label: "Orders", icon: "M5 6h14M5 12h14M5 18h9" },
  { href: "/app/products", label: "Products", icon: "M4 8l8-4 8 4-8 4zm0 0v8l8 4 8-4V8" },
  { href: "/app/suppliers", label: "Suppliers", icon: "M8 11a3 3 0 100-6 3 3 0 000 6zm8 0a3 3 0 100-6 3 3 0 000 6zM3 20c0-3 2.5-5 5-5s5 2 5 5m-1-5c1-.6 2.4-1 4-1 2.5 0 5 2 5 5" },
  { href: "/app/rates", label: "Rates", icon: "M4 17l5-5 4 4 7-8M15 8h5v5" },
  { href: "/app/status", label: "Status", icon: "M12 3v4m0 10v4M3 12h4m10 0h4M6 6l2.5 2.5m7 7L18 18M6 18l2.5-2.5m7-7L18 6" },
] as const;

export const isActive = (path: string, href: string) => (href === "/app" ? path === "/app" : path.startsWith(href));

function Icon({ d }: { d: string }) {
  return (
    <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d={d} />
    </svg>
  );
}

/** Left rail on desktop, scrollable pill row on phones. */
export function Sidebar() {
  const path = usePathname() ?? "/app";
  return (
    <nav aria-label="App" className="lg:w-56 lg:shrink-0">
      <ul className="flex gap-2 overflow-x-auto pb-1 lg:sticky lg:top-6 lg:flex-col lg:overflow-visible">
        {APP_NAV.map((n) => {
          const on = isActive(path, n.href);
          return (
            <li key={n.href} className="shrink-0">
              <Link
                href={n.href}
                aria-current={on ? "page" : undefined}
                className={`flex items-center gap-3 rounded-full px-4 py-2.5 text-[15px] font-medium transition ${
                  on ? "bg-lemon text-ink" : "text-paper/80 hover:bg-paper/10 hover:text-paper"
                }`}
              >
                <Icon d={n.icon} />
                {n.label}
              </Link>
            </li>
          );
        })}
        <li className="mt-4 hidden border-t border-paper/10 pt-4 lg:block">
          <Link href="/owner" className="flex items-center gap-3 rounded-full px-4 py-2 text-sm text-paper/60 hover:text-lemon">
            Owner console ↗
          </Link>
          <Link href="/docs" className="flex items-center gap-3 rounded-full px-4 py-2 text-sm text-paper/60 hover:text-lemon">
            Docs ↗
          </Link>
        </li>
      </ul>
    </nav>
  );
}
