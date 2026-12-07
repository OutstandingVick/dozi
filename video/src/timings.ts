/**
 * Scene timings in seconds, matched to the voiceover script.
 * After recording the voiceover, adjust these numbers so each scene starts when its line starts.
 * Everything else (total length, transitions) follows from them.
 */
export const FPS = 30;

export const SCENES = [
  { id: "hook", start: 0, end: 7 },
  { id: "problem", start: 7, end: 20 },
  { id: "risk", start: 20, end: 27 },
  { id: "intro", start: 27, end: 33 },
  { id: "how", start: 33, end: 50 },
  { id: "checks", start: 50, end: 63 },
  { id: "chat", start: 63, end: 70 },
  { id: "handoff", start: 70, end: 75 },
] as const;

export type SceneId = (typeof SCENES)[number]["id"];

export const TOTAL_SECONDS = SCENES[SCENES.length - 1].end;
export const sec = (s: number) => Math.round(s * FPS);
export const sceneFrames = (id: SceneId) => {
  const s = SCENES.find((x) => x.id === id)!;
  return { from: sec(s.start), duration: sec(s.end - s.start) };
};

/** Cross-fade length at each scene boundary. */
export const FADE = sec(0.4);
