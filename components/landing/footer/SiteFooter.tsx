import { FooterMeta } from "./FooterMeta";
import { FooterNav } from "./FooterNav";
import { PeekingMascot } from "./PeekingMascot";
import { SayHi } from "./SayHi";
import { WaveEdge } from "./WaveEdge";
import { Wordmark } from "./Wordmark";

/** Lemon footer: rising edge, peeking mascot, three columns, giant wordmark. */
export function SiteFooter() {
  return (
    <footer aria-label="Site footer" className="relative mt-16 w-full overflow-hidden text-ink">
      <div className="relative">
        <WaveEdge />
        <PeekingMascot className="absolute bottom-0 left-1/2 w-[220px] -translate-x-1/2 sm:w-[340px]" />
      </div>
      <div className="bg-lemon">
        <div className="mx-auto grid w-full max-w-6xl gap-10 px-4 pb-10 pt-8 md:pt-12 sm:px-8 md:grid-cols-3">
          <FooterNav />
          <SayHi />
          <FooterMeta />
        </div>
        <Wordmark />
      </div>
    </footer>
  );
}
