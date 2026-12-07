import { C } from "./theme";

type P = { size?: number; color?: string; progress?: number };

export const Dollar = ({ size = 160, color = C.green }: P) => (
  <svg width={size} height={size} viewBox="0 0 100 100">
    <circle cx="50" cy="50" r="44" fill="none" stroke={color} strokeWidth="5" />
    <path d="M62 34c-3-4-8-6-13-6-7 0-12 4-12 10 0 13 26 8 26 22 0 6-6 11-13 11-6 0-11-3-14-7M50 20v60" fill="none" stroke={color} strokeWidth="5" strokeLinecap="round" />
  </svg>
);

export const Naira = ({ size = 160, color = C.gold }: P) => (
  <svg width={size} height={size} viewBox="0 0 100 100">
    <circle cx="50" cy="50" r="44" fill="none" stroke={color} strokeWidth="5" />
    <path d="M34 72V28l32 44V28M26 45h48M26 56h48" fill="none" stroke={color} strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

export const Clock = ({ size = 140, color = C.muted, progress = 0 }: P) => {
  const a = progress * Math.PI * 4;
  return (
    <svg width={size} height={size} viewBox="0 0 100 100">
      <circle cx="50" cy="50" r="42" fill="none" stroke={color} strokeWidth="5" />
      <line x1="50" y1="50" x2={50 + 26 * Math.sin(a / 12)} y2={50 - 26 * Math.cos(a / 12)} stroke={color} strokeWidth="6" strokeLinecap="round" />
      <line x1="50" y1="50" x2={50 + 34 * Math.sin(a)} y2={50 - 34 * Math.cos(a)} stroke={color} strokeWidth="4" strokeLinecap="round" />
    </svg>
  );
};

export const Shield = ({ size = 200, color = C.green, progress = 1 }: P) => (
  <svg width={size} height={size} viewBox="0 0 100 100">
    <path d="M50 8 86 22v26c0 22-15 38-36 46C29 86 14 70 14 48V22Z" fill="none" stroke={color} strokeWidth="5" strokeLinejoin="round" />
    <path d="M34 50l11 11 22-24" fill="none" stroke={color} strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" strokeDasharray="60" strokeDashoffset={60 * (1 - progress)} />
  </svg>
);

export const Check = ({ size = 48, color = C.green, progress = 1 }: P) => (
  <svg width={size} height={size} viewBox="0 0 48 48">
    <circle cx="24" cy="24" r="21" fill={progress > 0 ? color : "none"} fillOpacity={0.15 * progress} stroke={color} strokeOpacity={0.3 + 0.7 * progress} strokeWidth="3" />
    <path d="M14 25l7 7 13-15" fill="none" stroke={color} strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" strokeDasharray="34" strokeDashoffset={34 * (1 - progress)} />
  </svg>
);

export const Arrow = ({ size = 56, color = C.muted }: P) => (
  <svg width={size} height={size} viewBox="0 0 48 48">
    <path d="M8 24h30M28 13l11 11-11 11" fill="none" stroke={color} strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

export const Receipt = ({ size = 72, color = C.text }: P) => (
  <svg width={size} height={size} viewBox="0 0 48 48">
    <path d="M10 5h28v38l-5-4-5 4-4-4-4 4-5-4-5 4Z" fill="none" stroke={color} strokeWidth="3" strokeLinejoin="round" />
    <path d="M16 15h16M16 22h16M16 29h10" stroke={color} strokeWidth="3" strokeLinecap="round" />
  </svg>
);

export const Split = ({ size = 72, color = C.text }: P) => (
  <svg width={size} height={size} viewBox="0 0 48 48">
    <path d="M6 24h14M20 24l10-12h12M20 24h22M20 24l10 12h12" fill="none" stroke={color} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

export const Swap = ({ size = 72, color = C.text }: P) => (
  <svg width={size} height={size} viewBox="0 0 48 48">
    <path d="M8 16h28l-7-7M40 32H12l7 7" fill="none" stroke={color} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);
