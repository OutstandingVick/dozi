/** Code block: navy panel with a lemon language label. */
export function Code({ children, lang = "bash" }: { children: string; lang?: string }) {
  return (
    <figure className="my-5 overflow-hidden rounded-3xl bg-ink">
      <figcaption className="px-5 pt-3 font-mono text-[11px] uppercase tracking-wider text-lemon">{lang}</figcaption>
      <pre tabIndex={0} className="overflow-x-auto px-5 pb-5 pt-2 font-mono text-[13px] leading-relaxed text-paper">
        <code>{children.trim()}</code>
      </pre>
    </figure>
  );
}

/** Inline code: ink on a soft blue tint. */
export function C({ children }: { children: React.ReactNode }) {
  return <code className="rounded-md bg-blue/10 px-1.5 py-px font-mono text-[0.85em] text-blue">{children}</code>;
}
