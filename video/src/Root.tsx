import { Composition } from "remotion";
import { Demo, DEMO_SECONDS } from "./Demo";
import { Full } from "./Full";
import { Pitch } from "./Pitch";
import { FPS, sec, TOTAL_SECONDS } from "./timings";

export const RemotionRoot = () => (
  <>
    <Composition id="Pitch" component={Pitch} durationInFrames={sec(TOTAL_SECONDS)} fps={FPS} width={1920} height={1080} />
    <Composition id="Demo" component={Demo} durationInFrames={sec(DEMO_SECONDS)} fps={FPS} width={1920} height={1080} />
    <Composition id="Full" component={Full} durationInFrames={sec(TOTAL_SECONDS + DEMO_SECONDS)} fps={FPS} width={1920} height={1080} />
  </>
);
