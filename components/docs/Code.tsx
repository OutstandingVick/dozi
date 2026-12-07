/** Code block: navy panel with a lemon language label. */
export function Code({ children, lang = "bash" }: { children: string; lang?: string }) {
  return (
    <figure className="my-5 overflow-hidden rounded-3xl bg-ink">
      <figcaption className="px-4 pt-3 font-mono text-[11px] uppercase sm:px-5 tracking-wider text-lemon">{lang}</figcaption>
      <pre tabIndex={0} className="overflow-x-auto px-4 pb-4 pt-2 font-mono text-[12px] sm:px-5 sm:pb-5 sm:text-[13px] leading-relaxed text-paper">
        <code>{children.trim()}</code>
      </pre>
    </figure>
  );
}

/** Inline code: ink on a soft blue tint. */
export function C({ children }: { children: React.ReactNode }) {
  return <code className="break-words rounded-md bg-blue/10 px-1.5 py-px font-mono text-[0.85em] text-blue">{children}</code>;
}
