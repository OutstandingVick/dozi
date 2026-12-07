import Link from "next/link";
import { IconMenu2, IconWallet, IconX } from "@tabler/icons-react";

const LINKS = [
  { href: "/app", label: "App" },
  { href: "/owner", label: "For owners" },
  { href: "/docs/claiming", label: "For suppliers" },
  { href: "/docs", label: "Docs" },
  { href: "/agent", label: "Agent card" },
];

/** Floating pill navbar used on every Dozi page: mascot left, links centred, round wallet button right. */
export function NavBar({ sticky = true }: { sticky?: boolean } = {}) {
  return (
    <nav className={`${sticky ? "sticky top-3" : "relative pt-3"} z-40 mx-auto w-[calc(100%-1.5rem)] max-w-6xl`}>
      <div className="flex items-center justify-between rounded-full bg-paper px-4 py-2.5 text-ink shadow-[0_8px_30px_rgba(10,26,74,0.35)] sm:px-6">
        <Link href="/" aria-label="Dozi home" className="flex items-center gap-2">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/logo.svg" alt="" width={36} height={36} className="block" />
          <span className="whitespace-nowrap font-display text-lg font-bold">Dozi</span>
        </Link>
        <ul className="hidden items-center gap-10 whitespace-nowrap font-display text-[17px] font-medium lg:flex">
          {LINKS.map((l) => (
            <li key={l.href}>
              <Link href={l.href} className="underline-offset-8 decoration-blue decoration-2 hover:underline">
                {l.label}
              </Link>
            </li>
          ))}
        </ul>
        <div className="flex items-center gap-2">
        <details className="group relative lg:hidden">
          <summary
            aria-label="Menu"
            className="grid h-11 w-11 cursor-pointer list-none place-items-center rounded-full border-2 border-ink transition hover:bg-lemon [&::-webkit-details-marker]:hidden"
          >
            <IconMenu2 size={19} stroke={2.2} className="group-open:hidden" aria-hidden />
            <IconX size={19} stroke={2.2} className="hidden group-open:block" aria-hidden />
          </summary>
          <ul className="absolute right-0 top-14 w-56 rounded-3xl bg-paper p-2 font-display text-[17px] text-ink shadow-[0_12px_40px_rgba(10,26,74,0.45)]">
            {LINKS.map((l) => (
              <li key={l.href}>
                <Link href={l.href} className="block rounded-2xl px-4 py-3 hover:bg-lemon">
                  {l.label}
                </Link>
              </li>
            ))}
          </ul>
        </details>
        <Link
          href="/wallet"
          aria-label="My wallet" title="My wallet"
          className="grid h-11 w-11 place-items-center rounded-full border-2 border-ink transition hover:bg-lemon"
        >
          <IconWallet size={19} stroke={2.2} aria-hidden />
        </Link>
        </div>
      </div>
    </nav>
  );
}
