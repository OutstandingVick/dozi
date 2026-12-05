export type DocPage = { slug: string; title: string; icon: string };
export type DocSection = { title: string; pages: DocPage[] };

/** Sidebar order. Slug "" is /docs itself. */
export const DOCS_NAV: DocSection[] = [
  {
    title: "Getting started",
    pages: [
      { slug: "", title: "Introduction", icon: "👋" },
      { slug: "quickstart", title: "Quickstart", icon: "🚀" },
      { slug: "how-it-works", title: "How it works", icon: "🧭" },
    ],
  },
  {
    title: "Concepts",
    pages: [
      { slug: "invoices", title: "Invoices", icon: "🧾" },
      { slug: "cost-sheets", title: "Cost sheets", icon: "📐" },
      { slug: "guards", title: "Guards", icon: "🛡️" },
      { slug: "claims", title: "Claims", icon: "🎟️" },
      { slug: "receipts", title: "Receipts", icon: "📜" },
    ],
  },
  {
    title: "For owners",
    pages: [
      { slug: "app", title: "The app", icon: "🍱" },
      { slug: "owner-dashboard", title: "Owner dashboard", icon: "🗂️" },
      { slug: "invites", title: "Inviting suppliers", icon: "✉️" },
      { slug: "held-orders", title: "Held orders", icon: "✋" },
      { slug: "mandate", title: "Altana mandate", icon: "🔑" },
    ],
  },
  {
    title: "For suppliers",
    pages: [
      { slug: "join", title: "Joining with Google", icon: "🧵" },
      { slug: "claiming", title: "Claiming naira", icon: "💸" },
    ],
  },
  {
    title: "Reference",
    pages: [
      { slug: "contracts", title: "Contracts", icon: "📄" },
      { slug: "addresses", title: "Addresses", icon: "📍" },
      { slug: "api", title: "HTTP API", icon: "🔌" },
      { slug: "environment", title: "Environment", icon: "⚙️" },
      { slug: "scripts", title: "Scripts", icon: "🛠️" },
    ],
  },
  {
    title: "More",
    pages: [
      { slug: "security", title: "Security model", icon: "🔒" },
      { slug: "faq", title: "FAQ", icon: "❓" },
      { slug: "glossary", title: "Glossary", icon: "📚" },
    ],
  },
];

export const ALL_DOCS = DOCS_NAV.flatMap((s) => s.pages.map((p) => ({ ...p, section: s.title })));

export const docHref = (slug: string) => (slug ? `/docs/${slug}` : "/docs");

export function findDoc(slug: string) {
  const i = ALL_DOCS.findIndex((p) => p.slug === slug);
  return { page: ALL_DOCS[i], prev: ALL_DOCS[i - 1], next: ALL_DOCS[i + 1] };
}
