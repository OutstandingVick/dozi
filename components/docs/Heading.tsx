import type { ReactNode } from "react";

const slugify = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");

/** H2 in the display font with a lemon hover anchor. */
export function H2({ children }: { children: string }) {
  const id = slugify(children);
  return (
    <h2 id={id} className="group mt-12 scroll-mt-16 font-display text-[26px] font-bold leading-tight tracking-tight text-ink">
      {children}
      <a href={`#${id}`} aria-label={`Link to ${children}`} className="ml-2 rounded-full bg-lemon px-1.5 text-[16px] text-ink opacity-0 group-hover:opacity-100">
        #
      </a>
    </h2>
  );
}

export function H3({ children }: { children: ReactNode }) {
  return <h3 className="mt-7 font-display text-[19px] font-bold text-blue">{children}</h3>;
}

/** Body paragraph. */
export function P({ children }: { children: ReactNode }) {
  return <p className="my-3 text-[16.5px] leading-[1.75] text-ink/85">{children}</p>;
}
