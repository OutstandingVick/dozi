"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { DOCS_NAV, docHref } from "@/lib/docs/nav";

/** Notion-style left rail: workspace switcher, grouped pages with emoji icons. */
export function Sidebar() {
  const path = usePathname();
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-controls="docs-sidebar"
        className="fixed bottom-4 right-4 z-50 rounded-full bg-ink px-4 py-2.5 text-sm font-semibold text-lemon shadow-lg md:hidden"
      >
        {open ? "Close" : "☰ Pages"}
      </button>
      <aside
        id="docs-sidebar"
        className={`${open ? "translate-x-0" : "-translate-x-full"} fixed inset-y-0 left-0 z-40 w-64 shrink-0 overflow-y-auto border-r border-black/[0.06] bg-[#f7f7f5] px-2 py-3 text-[14px] text-[#5f5e5b] transition-transform md:sticky md:top-0 md:h-[100svh] md:translate-x-0`}
      >
        <Link href="/" className="mb-3 flex items-center gap-2 rounded-md px-2 py-1.5 hover:bg-black/[0.04]">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/logo.svg" alt="" width={22} height={22} className="rounded-[5px]" />
          <span className="font-semibold text-[#37352f]">Dozi Docs</span>
        </Link>
        {DOCS_NAV.map((section) => (
          <div key={section.title} className="mb-4">
            <p className="px-2 pb-1 text-[12px] font-medium text-[#91918e]">{section.title}</p>
            <ul>
              {section.pages.map((p) => {
                const href = docHref(p.slug);
                const active = path === href;
                return (
                  <li key={href}>
                    <Link
                      href={href}
                      onClick={() => setOpen(false)}
                      aria-current={active ? "page" : undefined}
                      className={`flex items-center gap-2 rounded-md px-2 py-1 hover:bg-black/[0.04] focus-visible:outline-2 focus-visible:outline-blue ${active ? "bg-black/[0.05] font-medium text-[#37352f]" : ""}`}
                    >
                      <span className="w-5 text-center" aria-hidden>
                        {p.icon}
                      </span>
                      {p.title}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </aside>
    </>
  );
}
