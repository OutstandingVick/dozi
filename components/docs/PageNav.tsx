import Link from "next/link";
import { docHref, type DocPage } from "@/lib/docs/nav";

/** Previous / next cards at the bottom of every page. */
export function PageNav({ prev, next }: { prev?: DocPage; next?: DocPage }) {
  return (
    <nav aria-label="Pages" className="mt-16 grid gap-3 border-t border-[#e9e9e7] pt-6 sm:grid-cols-2">
      {prev ? (
        <Link href={docHref(prev.slug)} className="rounded-md border border-[#e9e9e7] px-4 py-3 hover:bg-[#f7f7f5]">
          <span className="block text-[12px] text-[#91918e]">← Previous</span>
          <span className="font-medium">
            {prev.icon} {prev.title}
          </span>
        </Link>
      ) : (
        <span />
      )}
      {next && (
        <Link href={docHref(next.slug)} className="rounded-md border border-[#e9e9e7] px-4 py-3 text-right hover:bg-[#f7f7f5]">
          <span className="block text-[12px] text-[#91918e]">Next →</span>
          <span className="font-medium">
            {next.icon} {next.title}
          </span>
        </Link>
      )}
    </nav>
  );
}
