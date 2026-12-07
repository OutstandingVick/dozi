import { AbsoluteFill, Audio, getStaticFiles, interpolate, Sequence, staticFile, useCurrentFrame } from "remotion";
import { Checks, Chat, Handoff, Hook, How, Intro, Problem, Risk } from "./scenes";
import { FADE, SCENES, sec, type SceneId } from "./timings";
import { C } from "./theme";

const SCENE_COMPONENTS: Record<SceneId, () => React.JSX.Element> = { hook: Hook, problem: Problem, risk: Risk, intro: Intro, how: How, checks: Checks, chat: Chat, handoff: Handoff };

/** Fades a scene in and out at its edges so cuts feel calm. */
function Faded({ duration, last, children }: { duration: number; last: boolean; children: React.ReactNode }) {
  const f = useCurrentFrame();
  const o = last
    ? interpolate(f, [0, FADE], [0, 1], { extrapolateRight: "clamp" })
    : interpolate(f, [0, FADE, duration - FADE, duration], [0, 1, 1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  return <AbsoluteFill style={{ opacity: o }}>{children}</AbsoluteFill>;
}

const hasFile = (name: string) => getStaticFiles().some((f) => f.name === name);

export function Pitch() {
  return (
    <AbsoluteFill style={{ background: C.bg }}>
      {SCENES.map((s, i) => {
        const Scene = SCENE_COMPONENTS[s.id];
        const duration = sec(s.end - s.start);
        return (
          <Sequence key={s.id} from={sec(s.start)} durationInFrames={duration} name={s.id}>
            <Faded duration={duration} last={i === SCENES.length - 1}>
              <Scene />
            </Faded>
          </Sequence>
        );
      })}
      {hasFile("voiceover.mp3") && <Audio src={staticFile("voiceover.mp3")} />}
      {hasFile("music.mp3") && <Audio src={staticFile("music.mp3")} volume={0.12} />}
    </AbsoluteFill>
  );
}
