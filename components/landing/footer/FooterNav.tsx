import Link from "next/link";
import { NAV_LINKS } from "./links";

export function FooterNav() {
  return (
    <nav aria-label="Footer">
      <h2 className="font-display text-2xl font-bold">Navigation</h2>
      <ul className="mt-4 space-y-3 text-[17px]">
        {NAV_LINKS.map((l) => (
          <li key={l.href}>
            <Link href={l.href} className="underline-offset-4 decoration-2 hover:underline focus-visible:underline">
              {l.label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
