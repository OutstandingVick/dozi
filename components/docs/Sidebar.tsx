"use client";

import { IconMenu2, IconX } from "@tabler/icons-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { DOCS_NAV, docHref } from "@/lib/docs/nav";
import { DocIcon } from "./DocIcon";

/** Dozi-branded left rail: navy panel, grouped pages, lemon pill for the open page. */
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
        className="fixed bottom-4 right-4 z-50 flex items-center gap-2 rounded-full bg-lemon px-5 py-3 font-display text-sm font-bold text-ink shadow-[0_8px_30px_rgba(10,26,74,0.35)] md:hidden"
      >
        {open ? <><IconX size={16} aria-hidden /> Close</> : <><IconMenu2 size={16} aria-hidden /> Pages</>}
      </button>
      <aside
        id="docs-sidebar"
        className={`${open ? "translate-x-0" : "-translate-x-full"} fixed inset-y-0 left-0 z-40 w-64 shrink-0 overflow-y-auto bg-ink px-3 py-4 text-[14px] text-paper/75 transition-transform md:sticky md:top-0 md:h-[100svh] md:translate-x-0`}
      >
        <Link href="/" className="mb-4 flex items-center gap-2 rounded-full px-3 py-2 hover:bg-paper/10">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/logo.svg" alt="" width={22} height={22} className="rounded-[5px]" />
          <span className="font-display text-[16px] font-bold text-paper">Dozi Docs</span>
        </Link>
        {DOCS_NAV.map((section) => (
          <div key={section.title} className="mb-4">
            <p className="px-3 pb-1.5 font-mono text-[11px] uppercase tracking-wider text-lemon/80">{section.title}</p>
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
                      className={`flex items-center gap-2 rounded-full px-3 py-1.5 transition ${active ? "bg-lemon font-semibold text-ink" : "hover:bg-paper/10 hover:text-paper"}`}
                    >
                      <DocIcon slug={p.slug} size={17} className="shrink-0" />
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
