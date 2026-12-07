import { DocIcon } from "./DocIcon";

/** Docs page top: brand cover band, overlapping icon tile, display title, optional lede. */
export function PageHeader({ slug, title, lede }: { slug: string; title: string; lede?: string }) {
  return (
    <header>
      <div aria-hidden className="dz-docs-cover relative left-1/2 h-[4.5rem] w-[100vw] -translate-x-1/2 sm:h-24 md:w-[calc(100vw-16rem)]" />
      <div>
        <div className="relative z-10 -mt-10 grid h-20 w-20 place-items-center rounded-3xl bg-ink text-lemon shadow-[0_8px_30px_rgba(10,26,74,0.35)] sm:-mt-12 sm:h-24 sm:w-24" aria-hidden>
          <DocIcon slug={slug} size={44} />
        </div>
        <h1 className="mt-4 break-words font-display text-[30px] font-bold leading-[1.05] tracking-tight text-ink sm:text-[46px]">{title}</h1>
        {lede && <p className="mt-4 max-w-xl border-l-4 border-lemon pl-4 text-[16px] sm:text-[18px] leading-relaxed text-ink/75">{lede}</p>}
      </div>
    </header>
  );
}
