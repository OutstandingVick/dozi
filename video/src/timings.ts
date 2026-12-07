/**
 * Scene timings in seconds, matched to the voiceover script.
 * After recording the voiceover, adjust these numbers so each scene starts when its line starts.
 * Everything else (total length, transitions) follows from them.
 */
export const FPS = 30;

export const SCENES = [
  // Measured from public/voiceover.mp3 (73.5 s): each scene starts in the pause before its line.
  { id: "hook", start: 0, end: 5.9 },
  { id: "problem", start: 5.9, end: 21.2 },
  { id: "risk", start: 21.2, end: 26.8 },
  { id: "intro", start: 26.8, end: 31.5 },
  { id: "how", start: 31.5, end: 49.1 },
  { id: "checks", start: 49.1, end: 62.9 },
  { id: "chat", start: 62.9, end: 70.1 },
  { id: "handoff", start: 70.1, end: 75 },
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
