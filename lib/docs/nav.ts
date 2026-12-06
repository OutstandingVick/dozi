export type DocPage = { slug: string; title: string };
export type DocSection = { title: string; pages: DocPage[] };

/** Sidebar order. Slug "" is /docs itself. */
export const DOCS_NAV: DocSection[] = [
  {
    title: "Getting started",
    pages: [
      { slug: "", title: "Introduction" },
      { slug: "quickstart", title: "Quickstart" },
      { slug: "how-it-works", title: "How it works" },
    ],
  },
  {
    title: "Concepts",
    pages: [
      { slug: "invoices", title: "Invoices" },
      { slug: "cost-sheets", title: "Cost sheets" },
      { slug: "guards", title: "Guards" },
      { slug: "claims", title: "Claims" },
      { slug: "receipts", title: "Receipts" },
    ],
  },
  {
    title: "For owners",
    pages: [
      { slug: "app", title: "The app" },
      { slug: "owner-dashboard", title: "Owner dashboard" },
      { slug: "invites", title: "Inviting suppliers" },
      { slug: "held-orders", title: "Held orders" },
      { slug: "mandate", title: "Altana mandate" },
      { slug: "ai-chat", title: "Dozi in your AI chat" },
    ],
  },
  {
    title: "For suppliers",
    pages: [
      { slug: "join", title: "Joining with Google" },
      { slug: "claiming", title: "Claiming naira" },
    ],
  },
  {
    title: "Reference",
    pages: [
      { slug: "contracts", title: "Contracts" },
      { slug: "addresses", title: "Addresses" },
      { slug: "api", title: "HTTP API" },
      { slug: "environment", title: "Environment" },
      { slug: "scripts", title: "Scripts" },
    ],
  },
  {
    title: "More",
    pages: [
      { slug: "security", title: "Security model" },
      { slug: "faq", title: "FAQ" },
      { slug: "glossary", title: "Glossary" },
    ],
  },
];

export const ALL_DOCS = DOCS_NAV.flatMap((s) => s.pages.map((p) => ({ ...p, section: s.title })));

export const docHref = (slug: string) => (slug ? `/docs/${slug}` : "/docs");

export function findDoc(slug: string) {
  const i = ALL_DOCS.findIndex((p) => p.slug === slug);
  return { page: ALL_DOCS[i], prev: ALL_DOCS[i - 1], next: ALL_DOCS[i + 1] };
}
