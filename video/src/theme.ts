import { loadFont as loadDisplay } from "@remotion/google-fonts/SpecialGothicExpandedOne";
import { loadFont as loadAccent } from "@remotion/google-fonts/GasoekOne";
import { loadFont as loadBody } from "@remotion/google-fonts/Nunito";

/** Dozi brand, same as the site: navy ink, Dozi blue, lemon, white. */
export const C = {
  bg: "#0a1a4a",
  ink2: "#12276b",
  blue: "#1f4fff",
  lemon: "#fff44f",
  text: "#ffffff",
  // Kept as aliases so scenes read naturally: accent and money moments are lemon on navy.
  green: "#fff44f",
  gold: "#fff44f",
  red: "#ff8f8f",
  muted: "rgba(255,255,255,0.6)",
  card: "#12276b",
  line: "rgba(255,255,255,0.12)",
};

export const DISPLAY = loadDisplay().fontFamily;
export const ACCENT = loadAccent().fontFamily;
export const FONT = loadBody().fontFamily;
export const MONO = '"SF Mono", "JetBrains Mono", Menlo, monospace';
