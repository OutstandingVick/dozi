import type { ReactNode } from "react";

const TONES = {
  gray: "bg-[#f1f1ef]",
  yellow: "bg-[#fbf3db]",
  blue: "bg-[#e7f3f8]",
  red: "bg-[#fdebec]",
  green: "bg-[#edf3ec]",
} as const;

/** Notion callout: tinted block with a leading emoji. */
export function Callout({ icon = "💡", tone = "gray", children }: { icon?: string; tone?: keyof typeof TONES; children: ReactNode }) {
  return (
    <div className={`my-4 flex gap-3 rounded-md px-4 py-3.5 ${TONES[tone]}`}>
      <span className="text-[20px] leading-6" aria-hidden>
        {icon}
      </span>
      <div className="min-w-0 flex-1 leading-relaxed [&>p+p]:mt-2">{children}</div>
    </div>
  );
}
