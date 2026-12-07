import { IconArrowRight } from "@tabler/icons-react";
import Link from "next/link";
import type { ReactNode } from "react";

type Tone = "ink" | "blue" | "lemon" | "paper";

const TONES: Record<Tone, string> = {
  ink: "bg-ink-2/60 text-paper border border-paper/10",
  blue: "bg-blue text-paper",
  lemon: "bg-lemon text-ink",
  paper: "bg-paper text-ink",
};

/** A rounded bento card. `span` sets its width in the 6-column grid on large screens; on tablets wide cards (4+) take the full row and the rest sit two to a row. */
export function Bento({
  tone = "ink",
  span = 2,
  rows = 1,
  title,
  action,
  children,
  className = "",
}: {
  tone?: Tone;
  span?: 1 | 2 | 3 | 4 | 6;
  rows?: 1 | 2;
  title?: string;
  action?: { href: string; label: string };
  children: ReactNode;
  className?: string;
}) {
  const spans = { 1: "lg:col-span-1", 2: "lg:col-span-2", 3: "lg:col-span-3", 4: "lg:col-span-4", 6: "lg:col-span-6" }[span];
  return (
    <section className={`flex min-w-0 flex-col rounded-3xl p-4 sm:p-5 ${TONES[tone]} ${spans} ${rows === 2 ? "lg:row-span-2" : ""} ${span >= 4 ? "sm:col-span-2" : "sm:col-span-1"} ${className}`}>
      {(title || action) && (
        <header className="mb-3 flex items-center justify-between gap-3">
          {title && <h2 className="font-mono text-[12px] uppercase tracking-wider opacity-70">{title}</h2>}
          {action && (
            <Link href={action.href} className="rounded-full border border-current px-3 py-1 text-[12px] font-medium opacity-80 transition hover:opacity-100">
              {action.label} <IconArrowRight size={15} stroke={2.2} className="inline-block align-[-2px]" aria-hidden />
            </Link>
          )}
        </header>
      )}
      <div className="flex flex-1 flex-col">{children}</div>
    </section>
  );
}

/** The 6-column bento grid every /app page uses. */
export function BentoGrid({ children }: { children: ReactNode }) {
  return <div className="grid auto-rows-min grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-6">{children}</div>;
}
