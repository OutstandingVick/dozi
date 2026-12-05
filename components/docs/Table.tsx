import type { ReactNode } from "react";

/** Rounded table: navy header row, soft row lines, horizontal scroll on phones. */
export function Table({ head, rows }: { head: string[]; rows: ReactNode[][] }) {
  return (
    <div className="my-5 overflow-x-auto rounded-3xl border-2 border-ink/10">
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
  );
}
