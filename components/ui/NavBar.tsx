import Link from "next/link";

const LINKS = [
  { href: "/app", label: "App" },
  { href: "/owner", label: "For owners" },
  { href: "/docs/claiming", label: "For suppliers" },
  { href: "/docs", label: "Docs" },
  { href: "/agent.json", label: "Agent card" },
];

/** Floating pill navbar used on every Dozi page: mascot left, links centred, round wallet button right. */
export function NavBar({ sticky = true }: { sticky?: boolean } = {}) {
  return (
    <nav className={`${sticky ? "sticky top-3" : "relative pt-3"} z-40 mx-auto w-[calc(100%-1.5rem)] max-w-6xl`}>
      <div className="flex items-center justify-between rounded-full bg-paper px-4 py-2.5 text-ink shadow-[0_8px_30px_rgba(10,26,74,0.35)] sm:px-6">
        <Link href="/" aria-label="Dozi home" className="flex items-center gap-2">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/logo.svg" alt="" width={36} height={36} className="block" />
          <span className="font-display text-lg font-bold">Dozi</span>
        </Link>
        <ul className="hidden items-center gap-10 font-display text-[17px] font-medium md:flex">
          {LINKS.map((l) => (
            <li key={l.href}>
              <Link href={l.href} className="underline-offset-8 decoration-blue decoration-2 hover:underline">
                {l.label}
              </Link>
            </li>
          ))}
        </ul>
        <Link
          href="/wallet"
          aria-label="My wallet" title="My wallet"
          className="grid h-11 w-11 place-items-center rounded-full border-2 border-ink transition hover:bg-lemon"
        >
          <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
            <rect x="3" y="6" width="18" height="13" rx="2.5" />
            <path d="M3 10h18M16 14.5h2" />
          </svg>
        </Link>
      </div>
    </nav>
  );
}
