/** Docs page top: brand cover band, overlapping emoji icon, display title, optional lede. */
export function PageHeader({ icon, title, lede }: { icon: string; title: string; lede?: string }) {
  return (
    <header>
      <div aria-hidden className="dz-docs-cover relative left-1/2 h-36 w-[100vw] -translate-x-1/2 sm:h-48 md:w-[calc(100vw-16rem)]" />
      <div>
        <div className="relative z-10 -mt-10 text-[64px] leading-none sm:-mt-12 sm:text-[78px]" aria-hidden>
          {icon}
        </div>
        <h1 className="mt-4 font-display text-[36px] font-bold leading-[1.05] tracking-tight text-ink sm:text-[46px]">{title}</h1>
        {lede && <p className="mt-4 max-w-xl border-l-4 border-lemon pl-4 text-[18px] leading-relaxed text-ink/75">{lede}</p>}
      </div>
    </header>
  );
}
