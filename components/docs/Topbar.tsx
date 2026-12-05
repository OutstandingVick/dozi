"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ALL_DOCS, docHref } from "@/lib/docs/nav";

/** Breadcrumb bar: section / page, plus a link to the app. */
export function Topbar() {
  const path = usePathname();
  const page = ALL_DOCS.find((p) => docHref(p.slug) === path);
  return (
    <div className="sticky top-0 z-30 flex h-12 items-center gap-1.5 border-b-2 border-ink/10 bg-paper/90 px-4 font-mono text-[12px] text-ink/60 backdrop-blur">
      <Link href="/docs" className="rounded-full px-2 py-0.5 hover:bg-lemon hover:text-ink">
        Docs
      </Link>
      {page && (
        <>
          <span className="text-ink/25">/</span>
          <span className="hidden px-1.5 sm:inline">{page.section}</span>
          <span className="hidden text-ink/25 sm:inline">/</span>
          <span className="truncate px-1.5 font-semibold text-ink">
            {page.icon} {page.title}
          </span>
        </>
      )}
      <Link href="/owner" className="ml-auto rounded px-2 py-1 font-medium hover:bg-black/[0.04]">
        Open app ↗
      </Link>
    </div>
  );
}
