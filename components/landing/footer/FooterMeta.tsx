import { Socials } from "./Socials";

export function FooterMeta() {
  return (
    <div className="flex flex-col items-start gap-4 md:items-end">
      <Socials />
      <p className="font-display text-xl font-bold">© 2026 Dozi</p>
      <a href="#" className="text-[14px] underline underline-offset-4">Back to top ↑</a>
      <span className="inline-flex items-center gap-2 rounded-lg border-2 border-ink px-3 py-1.5 text-[14px]">
        <span className="h-2 w-2 rounded-full bg-blue" /> Built on Celo mainnet
      </span>
    </div>
  );
}
