/** Notion code block: gray panel with a language label. */
export function Code({ children, lang = "bash" }: { children: string; lang?: string }) {
  return (
    <figure className="my-4 overflow-hidden rounded-md bg-[#f7f6f3]">
      <figcaption className="px-4 pt-2.5 font-mono text-[11px] text-[#91918e]">{lang}</figcaption>
      <pre tabIndex={0} className="overflow-x-auto px-4 pb-4 pt-2 font-mono text-[13px] leading-relaxed text-[#37352f]">
        <code>{children.trim()}</code>
      </pre>
    </figure>
  );
}

/** Inline code, Notion's red-on-gray style. */
export function C({ children }: { children: React.ReactNode }) {
  return <code className="rounded bg-[rgba(135,131,120,0.15)] px-1 py-px font-mono text-[0.85em] text-[#eb5757]">{children}</code>;
}
