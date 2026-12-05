import type { ReactNode } from "react";

/** Simple Notion table: header row, hairline borders, horizontal scroll on phones. */
export function Table({ head, rows }: { head: string[]; rows: ReactNode[][] }) {
  return (
    <div className="my-4 overflow-x-auto">
      <table className="w-full border-collapse text-[14px]">
        <thead>
          <tr>
            {head.map((h) => (
              <th key={h} className="border border-[#e9e9e7] bg-[#f7f7f5] px-3 py-2 text-left font-medium text-[#5f5e5b]">
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={i}>
              {r.map((cell, j) => (
                <td key={j} className="border border-[#e9e9e7] px-3 py-2 align-top leading-snug">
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
