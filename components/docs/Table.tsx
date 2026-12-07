import type { ReactNode } from "react";

/** Rounded table: navy header row and soft row lines on wider screens; each row becomes a labelled card on phones. */
export function Table({ head, rows }: { head: string[]; rows: ReactNode[][] }) {
  return (
    <>
      <div className="my-5 hidden overflow-x-auto rounded-3xl border-2 border-ink/10 sm:block">
        <table className="w-full border-collapse text-[14px]">
          <thead>
            <tr>
              {head.map((h) => (
                <th key={h} className="bg-ink px-4 py-2.5 text-left font-mono text-[11px] font-medium uppercase tracking-wider text-lemon">
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((r, i) => (
              <tr key={i} className="odd:bg-paper even:bg-ink/[0.03]">
                {r.map((cell, j) => (
                  <td key={j} className="border-t border-ink/10 px-4 py-2.5 align-top leading-snug">
                    {cell}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <ul className="my-5 space-y-2 text-[14px] sm:hidden">
        {rows.map((r, i) => (
          <li key={i} className="rounded-3xl border-2 border-ink/10 px-4 py-3">
            <dl className="space-y-1.5">
              {r.map((cell, j) => (
                <div key={j} className="min-w-0">
                  <dt className="font-mono text-[10px] uppercase tracking-wider text-ink/50">{head[j]}</dt>
                  <dd className="break-words leading-snug">{cell}</dd>
                </div>
              ))}
            </dl>
          </li>
        ))}
      </ul>
    </>
  );
}
