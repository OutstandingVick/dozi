/** "Fig. 01": a lemon payout card drawn in CSS, tilted in 3D, on a blueprint grid. */
export function ClaimCard() {
  return (
    <figure className="relative mx-auto aspect-square w-full max-w-[420px] font-mono text-[11px] text-paper/60" aria-label="A Dozi claim card showing ₦1,460 ready to claim">
      <div className="absolute inset-[6%] rounded-full border border-dashed border-paper/15" />
      <div className="absolute inset-[22%] rounded-full border border-paper/10" />
      <div className="absolute left-1/2 top-0 h-full w-px bg-paper/10" />
      <div className="absolute left-0 top-1/2 h-px w-full bg-paper/10" />
      <figcaption className="absolute right-[4%] top-[4%] flex items-center gap-2">
        <span className="h-1.5 w-1.5 bg-lemon" /> Fig. 01 · Claim card
      </figcaption>
      <span className="absolute left-[2%] top-[52%]">y 0.42</span>
      <span className="absolute bottom-[8%] right-[4%]">x 1.46</span>

      <div className="absolute inset-0 flex items-center justify-center motion-safe:animate-[float_6s_ease-in-out_infinite]">
        <div className="[perspective:900px]">
          <div className="relative w-[230px] [transform:rotateX(52deg)_rotateZ(-28deg)] [transform-style:preserve-3d] sm:w-[260px]">
            {/* thickness */}
            <div className="absolute inset-0 translate-y-[10px] rounded-[22px] bg-[#c9bd1c]" />
            <div className="absolute inset-0 translate-y-[5px] rounded-[22px] bg-[#e6da2e]" />
            <div className="relative rounded-[22px] bg-lemon p-5 text-ink shadow-[0_40px_60px_-20px_rgba(0,0,0,0.6)]">
              <div className="flex items-center justify-between">
                <span className="rounded-md bg-ink px-2 py-0.5 font-display text-[13px] font-bold text-lemon">dozi</span>
                <span className="h-3 w-3 rounded-full bg-blue" />
              </div>
              <p className="mt-6 font-mono text-[10px] uppercase tracking-widest text-ink/60">Ready to claim</p>
              <p className="font-display text-4xl font-bold leading-none">₦1,460</p>
              <div className="mt-5 grid grid-cols-4 gap-1.5">
                {Array.from({ length: 8 }).map((_, i) => (
                  <span key={i} className={`h-6 rounded-md ${i === 7 ? "bg-blue" : "bg-ink"} shadow-[0_3px_0_0_rgba(0,0,0,0.35)]`} />
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </figure>
  );
}
