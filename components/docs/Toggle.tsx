import type { ReactNode } from "react";

/** Notion toggle block, built on <details> so it works without JS. */
export function Toggle({ title, children }: { title: string; children: ReactNode }) {
  return (
    <details className="group my-1.5">
      <summary className="flex cursor-pointer list-none items-start gap-1.5 rounded px-1 py-0.5 hover:bg-black/[0.03] focus-visible:outline-2 focus-visible:outline-blue [&::-webkit-details-marker]:hidden">
        <span aria-hidden className="mt-[3px] inline-block w-4 text-[11px] text-[#91918e] transition-transform group-open:rotate-90">
          ▶
        </span>
        <span className="font-medium">{title}</span>
      </summary>
      <div className="pb-2 pl-7 pt-1 leading-relaxed text-[#37352f] [&>p+p]:mt-2">{children}</div>
    </details>
  );
}
