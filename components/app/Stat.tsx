/** A big number with a small label, sized for bento cards. */
export function Stat({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <div className="flex flex-1 flex-col justify-end">
      <p className="font-display text-3xl font-bold leading-none tracking-tight sm:text-4xl">{value}</p>
      <p className="mt-2 text-sm opacity-80">{label}</p>
      {hint && <p className="mt-1 font-mono text-[11px] opacity-60">{hint}</p>}
    </div>
  );
}
