import type { ReactNode } from "react";
import { Img, interpolate, staticFile, useCurrentFrame } from "remotion";
import { Arrow, Check, Clock, Dollar, Naira, Receipt, Shield, Split, Swap } from "./icons";
import { Headline, Reveal, Stage, useIn } from "./motion";
import { sec } from "./timings";
import { C, MONO } from "./theme";

/* 1 · Hook (7s) */
export function Hook() {
  return (
    <Stage>
      <Reveal at={0.2} out={2.9}>
        <Headline>Sold to London.</Headline>
      </Reveal>
      <div style={{ position: "absolute", display: "flex", alignItems: "center", gap: 48 }}>
        <Reveal at={3.2} dx={-30} dy={0}>
          <Dollar size={170} />
        </Reveal>
        <Reveal at={3.4}>
          <Headline color={C.green}>$45 received.</Headline>
        </Reveal>
      </div>
    </Stage>
  );
}

/* 2 · The problem (13s) */
const SUPPLIERS = ["Tailor", "Fabric maker", "Farmer / Rider"];
export function Problem() {
  const f = useCurrentFrame();
  const clock = interpolate(f, [sec(11.6), sec(15.3)], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  return (
    <Stage style={{ gap: 80 }}>
      <div style={{ display: "flex", gap: 40 }}>
        {SUPPLIERS.map((s, i) => (
          <Reveal key={s} at={1.3 + i * 0.9}>
            <div style={{ width: 420, height: 260, borderRadius: 36, background: C.card, border: `2px solid ${C.line}`, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 20 }}>
              <Naira size={84} />
              <div style={{ fontSize: 48, fontWeight: 800 }}>
                {s} <span style={{ color: C.gold }}>₦</span>
              </div>
            </div>
          </Reveal>
        ))}
      </div>
      <Reveal at={11.6}>
        <div style={{ display: "flex", alignItems: "center", gap: 40 }}>
          <Clock size={130} progress={clock} />
          <Headline size={96} color={C.muted}>
            days… weeks
          </Headline>
        </div>
      </Reveal>
    </Stage>
  );
}

/* 3 · The risk (7s) */
const RISKS = ["Wrong amount.", "Paid twice.", "Scam account in a message."];
function Struck({ at, children }: { at: number; children: ReactNode }) {
  const strike = useIn(at + 0.5, 0.4);
  return (
    <Reveal at={at}>
      <div style={{ position: "relative", display: "inline-block" }}>
        <Headline size={96} color={strike > 0.5 ? C.muted : C.text}>
          {children}
        </Headline>
        <div style={{ position: "absolute", left: -10, top: "52%", height: 10, borderRadius: 5, background: C.red, width: `calc(${strike * 100}% + ${strike * 20}px)` }} />
      </div>
    </Reveal>
  );
}
export function Risk() {
  return (
    <Stage style={{ gap: 44 }}>
      {RISKS.map((r, i) => (
        <Struck key={r} at={1.1 + i * 1.3}>
          {r}
        </Struck>
      ))}
    </Stage>
  );
}

/* 4 · Introducing Dozi (6s) */
export function Intro() {
  const scale = interpolate(useIn(0.2, 0.6), [0, 1], [0.9, 1]);
  return (
    <Stage>
      <Reveal at={0.1} out={1.2}>
        <div style={{ transform: `scale(${scale})`, display: "flex", alignItems: "center", gap: 56 }}>
          <Img src={staticFile("logo.svg")} style={{ width: 260, height: 260 }} />
          <Headline size={260}>Dozi</Headline>
        </div>
      </Reveal>
      <div style={{ position: "absolute", display: "flex", flexDirection: "column", alignItems: "center", gap: 12 }}>
        <Reveal at={1.5}>
          <Headline size={104}>Sell abroad.</Headline>
        </Reveal>
        <Reveal at={2.4}>
          <Headline size={112} color={C.lemon} accent>
            Pay local suppliers instantly.
          </Headline>
        </Reveal>
      </div>
    </Stage>
  );
}

/* 5 · How it works (17s) */
const STEPS: { label: ReactNode; icon: (c: string) => ReactNode; at: number }[] = [
  { label: <>Customer pays USD₮</>, icon: (c) => <Dollar size={92} color={c} />, at: 0.5 },
  { label: "Dozi splits the order", icon: (c) => <Split size={92} color={c} />, at: 3.6 },
  { label: "Converts on Textile FX", icon: (c) => <Swap size={92} color={c} />, at: 6.8 },
  { label: <>Suppliers paid in cNGN</>, icon: (c) => <Naira size={92} color={c} />, at: 10.2 },
  { label: "Receipt", icon: (c) => <Receipt size={92} color={c} />, at: 15.6 },
];
const TONES = [
  { bg: "#1f4fff", fg: "#ffffff" },
  { bg: "#12276b", fg: "#ffffff" },
  { bg: "#ffffff", fg: "#0a1a4a" },
  { bg: "#fff44f", fg: "#0a1a4a" },
  { bg: "#12276b", fg: "#ffffff" },
];
export function How() {
  return (
    <Stage style={{ gap: 70 }}>
      <div style={{ display: "flex", alignItems: "center", gap: 18 }}>
        {STEPS.map((s, i) => (
          <div key={i} style={{ display: "flex", alignItems: "center", gap: 18 }}>
            {i > 0 && (
              <Reveal at={s.at - 0.3} dy={0} dx={-16}>
                <Arrow size={52} />
              </Reveal>
            )}
            <Reveal at={s.at}>
              <div style={{ width: 280, height: 300, borderRadius: 40, background: TONES[i].bg, color: TONES[i].fg, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 28, padding: 24, textAlign: "center" }}>
                {s.icon(TONES[i].fg)}
                <div style={{ fontSize: 34, fontWeight: 800, lineHeight: 1.2 }}>{s.label}</div>
              </div>
            </Reveal>
          </div>
        ))}
      </div>
      <Reveal at={1}>
        <div style={{ fontFamily: MONO, fontSize: 28, letterSpacing: 4, color: C.muted, textTransform: "uppercase" }}>
          <span style={{ display: "inline-block", width: 14, height: 14, borderRadius: 7, background: C.green, marginRight: 14 }} />
          Celo mainnet
        </div>
      </Reveal>
    </Stage>
  );
}

/* 6 · Dozi checks itself (13s) */
/** When each check is spoken, in seconds from the scene start. */
const CHECK_AT = [3.3, 4.6, 6.1, 7.4, 10.8];
const CHECKS = ["Real invoice", "Never paid twice", "Fair rate", "Only listed suppliers", "Scam notes caught"];
export function Checks() {
  const shield = useIn(0.6, 0.8);
  return (
    <Stage style={{ flexDirection: "row", gap: 140 }}>
      <Reveal at={0.2}>
        <Shield size={360} progress={shield} />
      </Reveal>
      <div style={{ display: "flex", flexDirection: "column", gap: 30 }}>
        {CHECKS.map((c, i) => (
          <CheckRow key={c} at={CHECK_AT[i]}>
            {c}
          </CheckRow>
        ))}
      </div>
    </Stage>
  );
}
function CheckRow({ at, children }: { at: number; children: ReactNode }) {
  const tick = useIn(at + 0.3, 0.4);
  return (
    <Reveal at={at} dx={30} dy={0}>
      <div style={{ display: "flex", alignItems: "center", gap: 30 }}>
        <Check size={66} progress={tick} />
        <div style={{ fontSize: 64, fontWeight: 800, letterSpacing: -1 }}>{children}</div>
      </div>
    </Reveal>
  );
}

/* 7 · In your AI chat (7s) */
function Bubble({ me, children }: { me?: boolean; children: ReactNode }) {
  return (
    <div
      style={{
        alignSelf: me ? "flex-end" : "flex-start",
        maxWidth: 1100,
        fontSize: 52,
        fontWeight: 500,
        padding: "30px 44px",
        borderRadius: 44,
        borderBottomRightRadius: me ? 12 : 44,
        borderBottomLeftRadius: me ? 44 : 12,
        background: me ? C.lemon : C.card,
        color: me ? C.bg : C.text,
        border: me ? "none" : `2px solid ${C.line}`,
      }}
    >
      {children}
    </div>
  );
}
export function Chat() {
  return (
    <Stage>
      <div style={{ width: 1300, display: "flex", flexDirection: "column", gap: 36 }}>
        <Reveal at={0.4}>
          <div style={{ display: "flex", flexDirection: "column" }}>
            <Bubble me>Bill Sarah $45 for the Ankara two-piece</Bubble>
          </div>
        </Reveal>
        <Reveal at={2.8}>
          <div style={{ display: "flex", flexDirection: "column" }}>
            <Bubble>
              Here&apos;s the pay link. <span style={{ color: C.green, textDecoration: "underline" }}>pay/inv_…</span>
            </Bubble>
          </div>
        </Reveal>
      </div>
    </Stage>
  );
}

/* 8 · Handoff (5s) */
export function Handoff() {
  const f = useCurrentFrame();
  const black = interpolate(f, [sec(3.8), sec(4.8)], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  return (
    <>
      <Stage style={{ gap: 40 }}>
        <Reveal at={0.2}>
          <div style={{ fontFamily: MONO, fontSize: 34, letterSpacing: 5, color: C.green, textTransform: "uppercase" }}>
            <span style={{ display: "inline-block", width: 16, height: 16, borderRadius: 8, background: C.green, marginRight: 16 }} />
            Live on Celo mainnet
          </div>
        </Reveal>
        <Reveal at={2.2}>
          <Headline size={128}>Let&apos;s see it work.</Headline>
        </Reveal>
      </Stage>
      <div style={{ position: "absolute", inset: 0, background: "#000", opacity: black }} />
    </>
  );
}
