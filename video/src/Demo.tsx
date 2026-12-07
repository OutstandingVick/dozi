import { AbsoluteFill, Audio, Img, interpolate, OffthreadVideo, Sequence, spring, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { C, DISPLAY, FONT, MONO } from "./theme";
import { FPS, sec } from "./timings";

/**
 * Part 2: the live demo. Each shot is a slice of a screen recording, sped up so it lasts exactly
 * as long as its voiceover line. VO line starts are measured from public/demo-vo.mp3's pauses.
 */
type Shot = { clip: "demo1.mp4" | "demo2.mp4"; from: number; to: number; vo: number; label: string; zoom?: { scale: number; origin: string } };

export const SHOTS: Shot[] = [
  { clip: "demo1.mp4", from: 0, to: 28, vo: 0, label: "The owner asks Claude", zoom: { scale: 2.2, origin: "50% 46%" } },
  { clip: "demo1.mp4", from: 28, to: 48, vo: 9.6, label: "Claude calls the Dozi MCP", zoom: { scale: 2, origin: "46% 0%" } },
  { clip: "demo1.mp4", from: 48, to: 54.5, vo: 13.6, label: "Invoice and pay link", zoom: { scale: 2.2, origin: "45% 13%" } },
  { clip: "demo1.mp4", from: 55, to: 64.5, vo: 19.6, label: "The customer's pay page" },
  { clip: "demo2.mp4", from: 0, to: 26, vo: 26.9, label: "She pays in USD₮" },
  { clip: "demo2.mp4", from: 26, to: 30, vo: 34.2, label: "Payment received" },
  { clip: "demo2.mp4", from: 30, to: 56, vo: 36.8, label: "The agent settles", zoom: { scale: 3, origin: "2% 88%" } },
  { clip: "demo2.mp4", from: 57, to: 82, vo: 45.2, label: "The receipt, from Claude", zoom: { scale: 2, origin: "46% 6%" } },
  { clip: "demo2.mp4", from: 84, to: 105, vo: 53.3, label: "The supplier claims ₦1,500", zoom: { scale: 1.6, origin: "50% 25%" } },
];
const VO_END = 64.2;
const OUTRO = 4;
export const DEMO_SECONDS = VO_END + 1.5 + OUTRO;

function ShotView({ shot, duration }: { shot: Shot; duration: number }) {
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  const rate = (shot.to - shot.from) / (duration / fps);
  const enter = spring({ frame: f, fps, config: { damping: 200 }, durationInFrames: 12 });
  const fade = interpolate(f, [0, 6, duration - 6, duration], [0, 1, 1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  return (
    <AbsoluteFill style={{ opacity: fade }}>
      <div
        style={{
          position: "absolute",
          left: (1920 - 890 * 1.66) / 2,
          width: 890 * 1.66,
          top: 130,
          height: 890,
          borderRadius: 32,
          overflow: "hidden",
          background: "#fff",
          boxShadow: "0 30px 80px rgba(0,0,0,0.45)",
          transform: `scale(${0.97 + 0.03 * enter})`,
        }}
      >
        <OffthreadVideo
          src={staticFile(shot.clip)}
          startFrom={Math.round(shot.from * FPS)}
          playbackRate={rate}
          muted
          style={{
            width: "100%",
            height: "100%",
            objectFit: "cover",
            background: "#1d1f24",
            transform: shot.zoom ? `scale(${shot.zoom.scale})` : undefined,
            transformOrigin: shot.zoom?.origin,
          }}
        />
      </div>
      <div style={{ position: "absolute", left: (1920 - 890 * 1.66) / 2, top: 44, display: "flex", alignItems: "center", gap: 18, transform: `translateY(${(1 - enter) * 12}px)` }}>
        <span style={{ background: C.lemon, color: C.bg, fontFamily: MONO, fontSize: 24, fontWeight: 700, borderRadius: 999, padding: "8px 18px" }}>
          {String(SHOTS.indexOf(shot) + 1).padStart(2, "0")}
        </span>
        <span style={{ color: C.text, fontFamily: DISPLAY, fontSize: 40 }}>{shot.label}</span>
      </div>
      <div style={{ position: "absolute", right: (1920 - 890 * 1.66) / 2 + 4, top: 54, color: C.muted, fontFamily: MONO, fontSize: 22 }}>Live on Celo mainnet</div>
    </AbsoluteFill>
  );
}

function Outro() {
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  const s = spring({ frame: f, fps, config: { damping: 200 } });
  return (
    <AbsoluteFill style={{ background: C.bg, alignItems: "center", justifyContent: "center", gap: 28 }}>
      <Img src={staticFile("logo.svg")} style={{ width: 160, height: 160, transform: `scale(${0.8 + 0.2 * s})`, opacity: s }} />
      <div style={{ fontFamily: DISPLAY, fontSize: 96, color: C.text, opacity: s }}>Dozi</div>
      <div style={{ fontFamily: FONT, fontSize: 40, color: C.lemon, opacity: s }}>Sell abroad. Pay local suppliers instantly.</div>
      <div style={{ fontFamily: MONO, fontSize: 26, color: C.muted, opacity: s }}>dozipay.vercel.app</div>
    </AbsoluteFill>
  );
}

export function Demo() {
  return (
    <AbsoluteFill style={{ background: C.bg }}>
      {SHOTS.map((shot, i) => {
        const start = sec(shot.vo);
        const end = sec(i + 1 < SHOTS.length ? SHOTS[i + 1].vo : VO_END + 1.5);
        return (
          <Sequence key={i} from={start} durationInFrames={end - start} name={shot.label}>
            <ShotView shot={shot} duration={end - start} />
          </Sequence>
        );
      })}
      <Sequence from={sec(VO_END + 1.5)} durationInFrames={sec(OUTRO)} name="outro">
        <Outro />
      </Sequence>
      <Audio src={staticFile("demo-vo.mp3")} />
    </AbsoluteFill>
  );
}
