# Dozi pitch video (Part 1)

A 75-second, 1920×1080, 30 fps pitch built with [Remotion](https://www.remotion.dev). It ends on a "Let's see it work." handoff card, so the live demo (Part 2) can be appended after it.

```bash
cd video
npm install
npx remotion studio                          # preview in the browser
npx remotion render Pitch out/pitch.mp4      # export
```

## Audio

Both tracks are optional; the video renders without them.

- `public/voiceover.mp3` plays at full volume from 0:00.
- `public/music.mp3` plays underneath at volume 0.12.

## Matching the timings to your voiceover

Every scene's start and end, in seconds, lives in `src/timings.ts`:

```ts
export const SCENES = [
  { id: "hook", start: 0, end: 7 },
  { id: "problem", start: 7, end: 20 },
  ...
  { id: "handoff", start: 70, end: 75 },
];
```

1. Drop `voiceover.mp3` into `public/` and open the studio.
2. Note the second each line of the script starts (the studio timeline shows the waveform).
3. Set each scene's `start` to that second, and its `end` to the next scene's `start`. The last `end` sets the total length.

Animations inside each scene are timed from the scene's own start, so they move with it. If a scene gets much shorter or longer, adjust the `at={…}` values in `src/scenes.tsx` for that scene.

## Files

- `src/timings.ts`: scene timings and fps
- `src/theme.ts`: colours (#0B0F0C background, #F4F7EF text, #B7E07A green, #E8C46A naira gold)
- `src/scenes.tsx`: the eight scenes
- `src/icons.tsx`: dollar, naira, clock, shield, check, arrow, receipt icons, drawn in SVG
- `src/Pitch.tsx`: puts the scenes on the timeline with short cross-fades and adds the audio
