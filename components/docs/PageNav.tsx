import { IconArrowLeft, IconArrowRight } from "@tabler/icons-react";
import Link from "next/link";
import { docHref, type DocPage } from "@/lib/docs/nav";
import { DocIcon } from "./DocIcon";

/** Previous / next cards at the bottom of every page. */
export function PageNav({ prev, next }: { prev?: DocPage; next?: DocPage }) {
  return (
    <nav aria-label="Pages" className="mt-16 grid gap-3 border-t-2 border-ink/10 pt-6 sm:grid-cols-2">
      {prev ? (
        <Link href={docHref(prev.slug)} className="rounded-3xl bg-ink px-5 py-4 text-paper transition hover:bg-blue">
          <span className="block font-mono text-[11px] uppercase tracking-wider text-lemon"><IconArrowLeft size={13} stroke={2.4} className="inline-block align-[-2px]" aria-hidden /> Previous</span>
          <span className="font-display font-bold">
            <DocIcon slug={prev.slug} size={18} className="mr-1.5 inline-block align-[-3px]" />{prev.title}
          </span>
        </Link>
      ) : (
        <span />
      )}
      {next && (
        <Link href={docHref(next.slug)} className="rounded-3xl bg-lemon px-5 py-4 text-right text-ink transition hover:bg-blue hover:text-paper">
          <span className="block font-mono text-[11px] uppercase tracking-wider opacity-70">Next <IconArrowRight size={13} stroke={2.4} className="inline-block align-[-2px]" aria-hidden /></span>
          <span className="font-display font-bold">
            <DocIcon slug={next.slug} size={18} className="mr-1.5 inline-block align-[-3px]" />{next.title}
          </span>
        </Link>
      )}
    </nav>
  );
}
