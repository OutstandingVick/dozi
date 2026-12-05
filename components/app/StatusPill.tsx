const STYLE: Record<string, string> = {
  settled: "bg-lemon text-ink",
  held: "bg-[#ffb020] text-ink",
  failed: "bg-[#ff8f8f] text-ink",
  rejected: "bg-paper/20 text-paper",
  paid: "bg-blue text-paper",
  open: "border border-paper/30 text-paper/70",
};

/** Order status as a small rounded pill. */
export function StatusPill({ status }: { status: string }) {
  return <span className={`inline-flex rounded-full px-2.5 py-0.5 font-mono text-[11px] ${STYLE[status] ?? STYLE.open}`}>{status}</span>;
}
