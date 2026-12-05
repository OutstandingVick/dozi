import Link from "next/link";

/** Top bar of the /app shell: logo, product label, network chip and a link to the owner console. */
export function AppTop() {
  return (
    <header className="mx-auto flex w-full max-w-7xl items-center gap-3 px-4 py-4 sm:px-6">
      <Link href="/" aria-label="Dozi home" className="flex items-center gap-2">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/logo.svg" alt="" width={34} height={34} />
        <span className="font-display text-lg font-bold">Dozi</span>
      </Link>
      <span className="rounded-full bg-paper/10 px-2.5 py-0.5 font-mono text-[11px] text-paper/70">app</span>
      <span className="ml-auto hidden items-center gap-2 rounded-full border border-paper/20 px-3 py-1 font-mono text-[11px] text-paper/70 sm:flex">
        <span className="h-2 w-2 rounded-full bg-lemon" /> Celo mainnet
      </span>
      <Link href="/owner" className="rounded-full bg-paper px-4 py-2 text-sm font-semibold text-ink transition hover:bg-lemon">
        Owner
      </Link>
    </header>
  );
}
