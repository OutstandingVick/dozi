import type { ReactNode } from "react";
import { IconBulb, type Icon } from "@tabler/icons-react";

const TONES = {
  gray: "bg-ink/[0.05] text-ink",
  yellow: "bg-lemon text-ink",
  blue: "bg-blue text-paper [&_a]:!text-paper [&_code]:!bg-paper/20 [&_code]:!text-paper",
  red: "bg-[#ffe3e3] text-ink ring-2 ring-[#ff8f8f]",
  green: "bg-ink text-paper [&_a]:!text-lemon [&_code]:!bg-paper/15 [&_code]:!text-lemon",
} as const;

/** Bento-style callout: rounded brand-coloured block with a leading Tabler icon (emoji strings still render while pages move over). */
export function Callout({ icon: I = IconBulb, tone = "gray", children }: { icon?: Icon | string; tone?: keyof typeof TONES; children: ReactNode }) {
  return (
    <div className={`my-5 flex gap-3 rounded-3xl px-5 py-4 ${TONES[tone]}`}>
      <span className="mt-0.5 shrink-0" aria-hidden>
        {typeof I === "string" ? <span className="text-[20px] leading-6">{I}</span> : <I size={22} stroke={1.9} />}
      </span>
      <div className="min-w-0 flex-1 leading-relaxed [&>p+p]:mt-2">{children}</div>
    </div>
  );
}
