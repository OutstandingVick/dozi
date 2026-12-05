/** The Dozi "D" peeking over the footer edge, drawn in lemon outline like a sticker. */
export function PeekingMascot({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 400 320" aria-hidden className={`dz-peek ${className}`}>
      <g fill="#0a1a4a" stroke="#fff44f" strokeWidth="12" strokeLinejoin="round" strokeLinecap="round">
        {/* body */}
        <path d="M110 300V120h90a110 110 0 0 1 110 110v70" />
        {/* naira coin, tossed in the air */}
        <g transform="rotate(18 300 70)">
          <circle cx="300" cy="70" r="40" />
          <path d="M286 88V52l28 36V52M280 64h40M280 76h40" fill="none" strokeWidth="7" />
        </g>
        {/* hands gripping the edge */}
        <path d="M86 286l52-8 4 38-50 4z" />
        <path d="M282 278l52 8-6 34-50-4z" />
      </g>
      {/* peeking eyes */}
      <g fill="none" stroke="#fff44f" strokeWidth="10" strokeLinecap="round">
        <path d="M168 262q16-14 32 0" />
        <path d="M232 262q16-14 32 0" />
      </g>
    </svg>
  );
}
