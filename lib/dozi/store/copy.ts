import type { Db } from "./db";

export const COPY_TABLES = ["products", "invoices", "events", "kv"] as const;

/**
 * Copy every row of the Dozi tables from one store to another. Existing rows (same primary key)
 * are left alone, so it is safe to run again. Returns rows read and rows inserted per table.
 */
export async function copyStore(from: Db, to: Db, opts: { dryRun?: boolean } = {}) {
  const report: Record<string, { read: number; inserted: number }> = {};
  for (const table of COPY_TABLES) {
    const rows = await from.all<Record<string, unknown>>(`SELECT * FROM ${table}`);
    let inserted = 0;
    if (!opts.dryRun && rows.length) {
      await to.tx(async (tx) => {
        for (const row of rows) {
          const cols = Object.keys(row);
          const res = await tx.run(
            `INSERT OR IGNORE INTO ${table} (${cols.join(", ")}) VALUES (${cols.map(() => "?").join(", ")})`,
            cols.map((c) => row[c] as string | number | null),
          );
          inserted += res.changes;
        }
      });
    }
    report[table] = { read: rows.length, inserted };
  }
  return report;
}
