import type { CSSProperties, ReactNode } from "react";
import { Easing, interpolate, useCurrentFrame } from "remotion";
import { sec } from "./timings";
import { ACCENT, C, DISPLAY, FONT } from "./theme";

const ease = Easing.bezier(0.22, 1, 0.36, 1);

/** 0→1 progress starting at `at` seconds into the scene, over `dur` seconds. */
export function useIn(at: number, dur = 0.45) {
  const f = useCurrentFrame();
  return interpolate(f, [sec(at), sec(at + dur)], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: ease });
}

/** Fades and slides children in at `at` seconds; optionally out at `out`. */
export function Reveal({ at = 0, out, dy = 28, dx = 0, children, style }: { at?: number; out?: number; dy?: number; dx?: number; children: ReactNode; style?: CSSProperties }) {
  const p = useIn(at);
  const q = useIn(out ?? 1e6, 0.35);
  const o = p * (1 - q);
  return <div style={{ opacity: o, transform: `translate(${(1 - p) * dx}px, ${(1 - p) * dy - q * 16}px)`, ...style }}>{children}</div>;
}

export function Stage({ children, style }: { children: ReactNode; style?: CSSProperties }) {
  return (
    <div style={{ position: "absolute", inset: 0, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 36, fontFamily: FONT, color: C.text, ...style }}>
      {children}
    </div>
  );
}

/** Big type in Dozi's display face; `accent` switches to the chunky Gasoek face used for the hero line on the site. */
export const Headline = ({ children, size = 112, color = C.text, accent }: { children: ReactNode; size?: number; color?: string; accent?: boolean }) => (
  <div style={{ fontFamily: accent ? ACCENT : DISPLAY, fontSize: size * (accent ? 1 : 0.86), fontWeight: 400, letterSpacing: accent ? -1 : -2, lineHeight: 1.05, textAlign: "center", color }}>{children}</div>
);

export const Sub = ({ children, color = C.muted }: { children: ReactNode; color?: string }) => (
  <div style={{ fontSize: 44, fontWeight: 500, letterSpacing: -0.5, textAlign: "center", color }}>{children}</div>
);
