import type { ReactNode } from "react";

export function Bullets({ items }: { items: ReactNode[] }) {
  return (
    <ul className="my-2 space-y-1 pl-6 [list-style:disc] marker:text-[#37352f]">
      {items.map((it, i) => (
        <li key={i} className="pl-1 leading-[1.7]">
          {it}
        </li>
      ))}
    </ul>
  );
}

/** Numbered steps. */
export function Steps({ items }: { items: ReactNode[] }) {
  return (
    <ol className="my-2 space-y-1 pl-6 [list-style:decimal]">
      {items.map((it, i) => (
        <li key={i} className="pl-1 leading-[1.7]">
          {it}
        </li>
      ))}
    </ol>
  );
}

/** Notion to-do list, read-only. */
export function Todos({ items }: { items: { done: boolean; text: ReactNode }[] }) {
  return (
    <ul className="my-2 space-y-1">
      {items.map((t, i) => (
        <li key={i} className="flex items-start gap-2 leading-[1.7]">
          <span
            aria-hidden
            className={`mt-[5px] grid h-4 w-4 shrink-0 place-items-center rounded-[3px] border text-[11px] ${t.done ? "border-blue bg-blue text-white" : "border-[#c7c6c4]"}`}
          >
            {t.done ? "✓" : ""}
          </span>
          <span className={t.done ? "text-[#91918e] line-through" : ""}>{t.text}</span>
        </li>
      ))}
    </ul>
  );
}
