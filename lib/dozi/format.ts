/** Display helpers shared by /app pages. */
export const naira = (n: number | string | null | undefined, digits = 0) =>
  n == null || n === "" ? "—" : `₦${Number(n).toLocaleString("en-NG", { maximumFractionDigits: digits })}`;

export const usd = (n: number | string | null | undefined) => (n == null || n === "" ? "—" : `$${Number(n).toFixed(2)}`);

export const shortAddr = (a: string) => (a.length > 12 ? `${a.slice(0, 6)}…${a.slice(-4)}` : a);

/** "3 min ago" style relative time; falls back to a date after a week. */
export function ago(iso: string | null | undefined, now: number | undefined): string {
  if (!iso || now === undefined) return "—";
  const t = Date.parse(iso.includes("T") || iso.endsWith("Z") ? iso : `${iso.replace(" ", "T")}Z`);
  if (Number.isNaN(t)) return iso;
  const s = Math.max(0, Math.round((now - t) / 1000));
  if (s < 60) return "just now";
  if (s < 3600) return `${Math.floor(s / 60)} min ago`;
  if (s < 86_400) return `${Math.floor(s / 3600)} h ago`;
  if (s < 604_800) return `${Math.floor(s / 86_400)} d ago`;
  return new Date(t).toISOString().slice(0, 10);
}
