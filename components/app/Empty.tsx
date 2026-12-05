import Link from "next/link";

/** Friendly empty or unavailable state with the mascot and an optional next step. */
export function Empty({ title, body, cta }: { title: string; body?: string; cta?: { href: string; label: string } }) {
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-3 py-8 text-center">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/logo.svg" alt="" width={48} height={48} className="dz-peek opacity-90" />
      <p className="font-display text-lg font-bold">{title}</p>
      {body && <p className="max-w-sm text-sm opacity-70">{body}</p>}
      {cta && (
        <Link href={cta.href} className="dz-btn mt-1 rounded-full">
          {cta.label}
        </Link>
      )}
    </div>
  );
}
