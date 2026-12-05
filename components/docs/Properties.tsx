import type { ReactNode } from "react";

/** Key facts under the title: icon · name · value rows on a soft panel. */
export function Properties({ items }: { items: { icon: string; name: string; value: ReactNode }[] }) {
  return (
    <dl className="my-6 space-y-1 rounded-3xl bg-ink/[0.04] px-5 py-4 text-[14px]">
      {items.map((p) => (
        <div key={p.name} className="flex items-start gap-2 py-0.5">
          <dt className="flex w-36 shrink-0 items-center gap-1.5 font-mono text-[12px] text-ink/55">
            <span aria-hidden>{p.icon}</span>
            {p.name}
          </dt>
          <dd className="min-w-0 text-ink">{p.value}</dd>
        </div>
      ))}
    </dl>
  );
}

/** Notion select tag. */
export function Tag({ children, color = "yellow" }: { children: ReactNode; color?: "yellow" | "blue" | "green" | "gray" | "red" }) {
  const c = {
    yellow: "bg-[#fdecc8] text-[#402c1b]",
    blue: "bg-[#d3e5ef] text-[#183347]",
    green: "bg-[#dbeddb] text-[#1c3829]",
    gray: "bg-[#e3e2e0] text-[#32302c]",
    red: "bg-[#ffe2dd] text-[#5d1715]",
  }[color];
  return <span className={`mr-1 inline-block rounded px-1.5 py-px text-[13px] ${c}`}>{children}</span>;
}
