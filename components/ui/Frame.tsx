import { NavBar } from "./NavBar";
import type { ReactNode } from "react";

/** Every Dozi page starts with the shared pill navbar. `section` and `right` are kept for older callers. */
// eslint-disable-next-line @typescript-eslint/no-unused-vars
export function AppBar(_props: { section?: string; right?: ReactNode }) {
  return (
    <div className="pb-2">
      <NavBar sticky={false} />
    </div>
  );
}

/** A narrow, phone-first page: app bar, content, and a "Fig." footer line. */
export function Frame({ section, fig, wide = false, children }: { section: string; fig: string; wide?: boolean | "xl"; children: ReactNode }) {
  return (
    <div className="flex min-h-[100svh] w-full flex-col bg-ink text-paper">
      <AppBar section={section} />
      <main className={`dz-page flex-1 ${wide === "xl" ? "max-w-4xl" : wide ? "max-w-2xl" : ""}`}>{children}</main>
      <footer className={`mx-auto flex w-full flex-wrap justify-between gap-x-4 ${wide === "xl" ? "max-w-4xl" : wide ? "max-w-2xl" : "max-w-md"} border-t border-paper/15 px-4 py-3 font-mono text-[11px] text-paper/50`}>
        <span>{fig}</span>
        <span>Celo mainnet</span>
      </footer>
    </div>
  );
}
