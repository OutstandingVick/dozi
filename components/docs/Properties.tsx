import type { ReactNode } from "react";
import type { Icon } from "@tabler/icons-react";

/** Key facts under the title: icon · name · value rows on a soft panel. */
export function Properties({ items }: { items: { icon: Icon; name: string; value: ReactNode }[] }) {
  return (
    <dl className="my-6 space-y-1 rounded-3xl bg-ink/[0.04] px-5 py-4 text-[14px]">
      {items.map((p) => (
        <div key={p.name} className="flex items-start gap-2 py-0.5">
          <dt className="flex w-28 shrink-0 items-center sm:w-36 gap-1.5 font-mono text-[12px] text-ink/55">
            <p.icon size={15} stroke={1.8} aria-hidden />
            {p.name}
          </dt>
          <dd className="min-w-0 break-words text-ink">{p.value}</dd>
        </div>
      ))}
    </dl>
  );
}

/** Pill tag in brand colours. */
export function Tag({ children, color = "yellow" }: { children: ReactNode; color?: "yellow" | "blue" | "green" | "gray" | "red" }) {
  const c = {
    yellow: "bg-lemon text-ink",
    blue: "bg-blue text-paper",
    green: "bg-ink text-lemon",
    gray: "bg-ink/10 text-ink",
    red: "bg-[#ff8f8f] text-ink",
  }[color];
  return <span className={`mr-1 inline-block rounded-full px-2.5 py-px text-[12px] font-semibold ${c}`}>{children}</span>;
}
