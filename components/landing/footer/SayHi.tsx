import Link from "next/link";

export function SayHi() {
  return (
    <div className="flex flex-col items-start md:items-center md:text-center">
      <h2 className="font-display text-2xl font-bold">Say Hi!</h2>
      <p className="mt-4 text-[17px]">Selling abroad? Pay your makers in naira.</p>
      <Link
        href="/owner"
        className="mt-5 rounded-full bg-ink px-8 py-4 font-display text-lg font-bold text-lemon transition hover:-translate-y-0.5 hover:bg-blue focus-visible:outline-4 focus-visible:outline-blue"
      >
        Let&rsquo;s get paid!
      </Link>
    </div>
  );
}
