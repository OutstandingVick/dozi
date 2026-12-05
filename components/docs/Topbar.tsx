"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ALL_DOCS, docHref } from "@/lib/docs/nav";

/** Breadcrumb bar like Notion's page header: section / page, plus a link back to the app. */
export function Topbar() {
  const path = usePathname();
  const page = ALL_DOCS.find((p) => docHref(p.slug) === path);
  return (
    <div className="sticky top-0 z-30 flex h-11 items-center gap-1.5 border-b border-black/[0.04] bg-white/90 px-4 text-[14px] text-[#5f5e5b] backdrop-blur">
      <Link href="/docs" className="rounded px-1.5 py-0.5 hover:bg-black/[0.04]">
        Docs
      </Link>
      {page && (
        <>
          <span className="text-[#c7c6c4]">/</span>
          <span className="hidden px-1.5 text-[#91918e] sm:inline">{page.section}</span>
          <span className="hidden text-[#c7c6c4] sm:inline">/</span>
          <span className="truncate px-1.5 text-[#37352f]">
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
