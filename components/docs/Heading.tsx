import type { ReactNode } from "react";

const slugify = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");

/** H2 with a hover anchor, Notion heading spacing. */
export function H2({ children }: { children: string }) {
  const id = slugify(children);
  return (
    <h2 id={id} className="group mt-10 scroll-mt-16 text-[24px] font-semibold leading-tight text-[#37352f]">
      {children}
      <a href={`#${id}`} aria-label={`Link to ${children}`} className="ml-2 text-[#c7c6c4] opacity-0 group-hover:opacity-100">
        #
      </a>
    </h2>
  );
}

export function H3({ children }: { children: ReactNode }) {
  return <h3 className="mt-6 text-[19px] font-semibold text-[#37352f]">{children}</h3>;
}

/** Body paragraph. */
export function P({ children }: { children: ReactNode }) {
  return <p className="my-2.5 text-[16px] leading-[1.7]">{children}</p>;
}
