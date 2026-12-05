"use client";

import { IconArrowRight } from "@tabler/icons-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ALL_DOCS, docHref } from "@/lib/docs/nav";
import { DocIcon } from "./DocIcon";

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
          <span className="flex min-w-0 items-center gap-1.5 truncate px-1.5 font-semibold text-ink">
            <DocIcon slug={page.slug} size={14} className="shrink-0" /> {page.title}
          </span>
        </>
      )}
      <Link href="/app" className="ml-auto rounded-full bg-ink px-3 py-1 font-sans text-[13px] font-semibold text-paper transition hover:bg-blue">
        Open app <IconArrowRight size={15} stroke={2.2} className="inline-block align-[-2px]" aria-hidden />
      </Link>
    </div>
  );
}
