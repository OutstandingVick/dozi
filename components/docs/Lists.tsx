import { IconCheck } from "@tabler/icons-react";
import type { ReactNode } from "react";

export function Bullets({ items }: { items: ReactNode[] }) {
  return (
    <ul className="my-3 space-y-1.5 pl-6 [list-style:disc] marker:text-blue">
      {items.map((it, i) => (
        <li key={i} className="pl-1 leading-[1.7]">
          {it}
        </li>
      ))}
    </ul>
  );
}

/** Numbered steps with lemon number badges. */
export function Steps({ items }: { items: ReactNode[] }) {
  return (
    <ol className="my-4 space-y-2.5">
      {items.map((it, i) => (
        <li key={i} className="flex items-start gap-3 leading-[1.7]">
          <span aria-hidden className="mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-full bg-lemon font-display text-[13px] font-bold text-ink">
            {i + 1}
          </span>
          <span className="min-w-0 flex-1">{it}</span>
        </li>
      ))}
    </ol>
  );
}

/** Read-only checklist in brand colours. */
export function Todos({ items }: { items: { done: boolean; text: ReactNode }[] }) {
  return (
    <ul className="my-2 space-y-1">
      {items.map((t, i) => (
        <li key={i} className="flex items-start gap-2 leading-[1.7]">
          <span
            aria-hidden
            className={`mt-[5px] grid h-4 w-4 shrink-0 place-items-center rounded-[4px] border-2 text-[10px] ${t.done ? "border-blue bg-blue text-paper" : "border-ink/30"}`}
          >
            {t.done ? <IconCheck size={14} stroke={3} aria-hidden /> : null}
          </span>
          <span className={t.done ? "text-ink/45 line-through decoration-lemon decoration-2" : ""}>{t.text}</span>
        </li>
      ))}
    </ul>
  );
}
