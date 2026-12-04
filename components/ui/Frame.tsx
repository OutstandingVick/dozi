import Link from "next/link";
import type { ReactNode } from "react";

/** The thin mono bar every Dozi page starts with, echoing the landing page's installer bar. */
export function AppBar({ section, right }: { section: string; right?: ReactNode }) {
  return (
    <div className="flex items-center gap-4 border-b border-paper/15 px-4 py-2 font-mono text-[12px] text-paper">
      <Link href="/" className="font-display font-bold text-lemon">
        D
      </Link>
      <Link href="/" className="hover:text-lemon">
        Dozi
      </Link>
      <span className="text-paper/50">{section}</span>
      <span className="ml-auto">{right ?? "₦ / USD₮"}</span>
    </div>
  );
}
