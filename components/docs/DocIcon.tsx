import { IconFile } from "@tabler/icons-react";
import { DOC_ICONS } from "@/lib/docs/icons";

/** The Tabler icon for a docs page. */
export function DocIcon({ slug, size = 18, className }: { slug: string; size?: number; className?: string }) {
  const I = DOC_ICONS[slug] ?? IconFile;
  return <I size={size} stroke={1.8} className={className} aria-hidden />;
}
