import { IconChevronRight } from "@tabler/icons-react";
import type { ReactNode } from "react";

/** FAQ-style toggle, built on <details> so it works without JS. */
export function Toggle({ title, children }: { title: string; children: ReactNode }) {
  return (
    <details className="group my-2 rounded-2xl border-2 border-ink/10 open:border-blue/40 open:bg-blue/[0.03]">
      <summary className="flex cursor-pointer list-none items-start gap-2 rounded-2xl px-4 py-3 hover:bg-lemon/40 [&::-webkit-details-marker]:hidden">
        <span aria-hidden className="mt-[3px] inline-block w-4 text-[11px] text-blue transition-transform group-open:rotate-90">
          <IconChevronRight size={16} stroke={2.4} aria-hidden />
        </span>
        <span className="font-semibold">{title}</span>
      </summary>
      <div className="px-4 pb-4 pl-10 leading-relaxed text-ink/85 [&>p+p]:mt-2">{children}</div>
    </details>
  );
}
