import { hashHue } from "./util";

/**
 * Interim artwork: until shows have real posters or photos, they borrow the photographs
 * from the approved Figma frames (public/assets), each with the title colour it was paired
 * with in Figma. Real artwork (your cover, the event poster, an artist photo, an uploaded
 * photo) always wins. Set to false to go back to plain panels.
 */
export const USE_FIGMA_PLACEHOLDER_ART = true;

const FRAMES: { image: string; color?: string }[] = [
  { image: "/assets/87d29ebc1bd86e2c.png", color: "#fff0df" },
  { image: "/assets/49de39af1b071106.png", color: "#f0e3f0" },
  { image: "/assets/21bcb11f961ed18b.png", color: "#dbffd9" },
  { image: "/assets/d17d43ee61b79f06.png", color: "#ffdab5" },
  { image: "/assets/a367a99c112291a3.png" },
  { image: "/assets/68a7596d25c4ec11.png" },
  { image: "/assets/f051abc24af9b1b7.png", color: "#ffc5a6" },
  { image: "/assets/72521bc7742102fb.png", color: "#c7d9ff" },
  { image: "/assets/5c97a04b06bfed8e.png", color: "#ddf090" },
  { image: "/assets/30001d658c38f407.png", color: "#fde6a9" },
];

/** The same show always gets the same frame. */
export function placeholderArt(seed: string): { image: string; color?: string } | undefined {
  if (!USE_FIGMA_PLACEHOLDER_ART) return undefined;
  return FRAMES[hashHue(seed) % FRAMES.length];
}
