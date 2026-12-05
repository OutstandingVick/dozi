import type { ReactNode } from "react";
import { findDoc } from "@/lib/docs/nav";
import { PageHeader } from "./PageHeader";
import { PageNav } from "./PageNav";

/** Wraps a docs page: header from the nav entry, body, prev/next. */
export function DocPage({ slug, lede, children }: { slug: string; lede?: string; children: ReactNode }) {
  const { page, prev, next } = findDoc(slug);
  return (
    <article>
      <PageHeader slug={page.slug} title={page.title} lede={lede} />
      <div className="mt-6">{children}</div>
      <PageNav prev={prev} next={next} />
    </article>
  );
}

export function docMeta(slug: string) {
  return { title: findDoc(slug).page.title };
}
