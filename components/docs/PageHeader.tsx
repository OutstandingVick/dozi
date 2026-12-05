/** Notion page top: cover band, overlapping emoji icon, big title, optional lede. */
export function PageHeader({ icon, title, lede }: { icon: string; title: string; lede?: string }) {
  return (
    <header>
      <div aria-hidden className="dz-docs-cover relative left-1/2 h-36 w-[100vw] -translate-x-1/2 sm:h-48 md:w-[calc(100vw-16rem)]" />
      <div>
        <div className="relative z-10 -mt-10 text-[64px] leading-none sm:-mt-12 sm:text-[78px]" aria-hidden>
          {icon}
        </div>
        <h1 className="mt-4 font-display text-[34px] leading-tight text-[#37352f] sm:text-[40px]">{title}</h1>
        {lede && <p className="mt-3 text-[17px] leading-relaxed text-[#5f5e5b]">{lede}</p>}
      </div>
    </header>
  );
}
