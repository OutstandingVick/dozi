import Link from "next/link";
import type { ReactNode } from "react";

/** The thin mono bar every Dozi page starts with, echoing the landing page's installer bar. */
export function AppBar({ section, right }: { section: string; right?: ReactNode }) {
  return (
    <div className="flex items-center gap-4 border-b border-paper/15 px-4 py-2 font-mono text-[12px] text-paper">
      <Link href="/" aria-label="Dozi home">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/logo.svg" alt="" width={20} height={20} className="block" />
      </Link>
      <Link href="/" className="hover:text-lemon">
        Dozi
      </Link>
      <span className="text-paper/50">{section}</span>
      <span className="ml-auto">{right ?? "₦ / USD₮"}</span>
    </div>
  );
}

/** A narrow, phone-first page: app bar, content, and a "Fig." footer line. */
export function Frame({ section, fig, wide = false, children }: { section: string; fig: string; wide?: boolean | "xl"; children: ReactNode }) {
  return (
    <div className="flex min-h-[100svh] w-full flex-col bg-ink text-paper">
      <AppBar section={section} />
      <main className={`dz-page flex-1 ${wide === "xl" ? "max-w-4xl" : wide ? "max-w-2xl" : ""}`}>{children}</main>
      <footer className={`mx-auto flex w-full justify-between ${wide === "xl" ? "max-w-4xl" : wide ? "max-w-2xl" : "max-w-md"} border-t border-paper/15 px-4 py-3 font-mono text-[11px] text-paper/50`}>
        <span>{fig}</span>
        <span>Celo mainnet</span>
      </footer>
    </div>
  );
}
