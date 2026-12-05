import type { ReactNode } from "react";

/** Page title block for /app pages. */
export function PageHead({ kicker, title, children }: { kicker: string; title: string; children?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div>
        <p className="dz-label">{kicker}</p>
        <h1 className="dz-title mt-2 text-3xl sm:text-4xl">{title}</h1>
      </div>
      {children}
    </div>
  );
}
