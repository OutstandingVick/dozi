import { Composition } from "remotion";
import { Pitch } from "./Pitch";
import { FPS, sec, TOTAL_SECONDS } from "./timings";

export const RemotionRoot = () => (
  <Composition id="Pitch" component={Pitch} durationInFrames={sec(TOTAL_SECONDS)} fps={FPS} width={1920} height={1080} />
);
