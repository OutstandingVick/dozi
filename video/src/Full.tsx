import { AbsoluteFill, Sequence } from "remotion";
import { Demo, DEMO_SECONDS } from "./Demo";
import { Pitch } from "./Pitch";
import { sec, TOTAL_SECONDS } from "./timings";

/** Part 1 (pitch) followed by Part 2 (live demo). */
export function Full() {
  return (
    <AbsoluteFill>
      <Sequence durationInFrames={sec(TOTAL_SECONDS)} name="Pitch">
        <Pitch />
      </Sequence>
      <Sequence from={sec(TOTAL_SECONDS)} durationInFrames={sec(DEMO_SECONDS)} name="Demo">
        <Demo />
      </Sequence>
    </AbsoluteFill>
  );
}
