"use client";

/**
 * The Wrapped background: an "adaptive aura" of large, soft colour fields that drift behind
 * every slide. It is mounted once by the player, so its motion never restarts between slides;
 * only the colours change, by a CSS colour transition (each field paints its gradient with
 * currentColor). Movement is transform and opacity only, in CSS keyframes: no per-frame React work.
 */
import { motion } from "framer-motion";
import { useEffect, useState } from "react";

export interface AuraTheme {
  /** Base colour under the light. */
  base: string;
  /** Two to four light colours, strongest first. */
  colors: string[];
  /** 0–1: how bright the fields are. Lower on photo-heavy slides so the photos lead. */
  strength: number;
  /** A light base (the lookbook's paper): fields blend normally instead of adding light. */
  light?: boolean;
}

const NAVY = "#101924";
/** A soft rose that warms the blues without shouting. */
const PINK = "#c2508e";
const t = (colors: string[], strength = 1, base = NAVY): AuraTheme => ({ base, colors, strength });

/** One palette per slide, by slide key. */
export const AURA: Record<string, AuraTheme> = {
  open: t(["#1f9a9c", "#2f6bff", PINK, "#36abab"]),
  total: t(["#2f6bff", "#1f9a9c", PINK, "#4a8dff"]),
  crowd: t(["#b98a3e", "#1b2f5c", "#8a6630"], 0.6),
  // The lookbook is a plain white page: no light at all
  fits: { base: "#ffffff", colors: ["#ffffff"], strength: 0, light: true },
  lineup: t(["#4b3bc4", "#2f6bff", PINK, "#6a5ae0"]),
  // Top genres: a flat Swiss editorial page, no light
  genres: { base: "#F8F7F3", colors: ["#F8F7F3"], strength: 0, light: true },
  // Travel map: white paper, no light
  places: { base: "#FFFFFF", colors: ["#FFFFFF"], strength: 0, light: true },
  festivals: t(["#c42d8c", "#d9a03a", "#a32c74"]),
  months: t(["#356bb8", "#7a4fd0", PINK, "#4a72d0"]),
  night: t(["#b8eeef", PINK, "#4a72d0"], 0.65),
  dna: t(["#3fc8e0", "#1f9a9c", "#dfeff0"]),
  summary: t(["#1f8a8a", "#356bb8", PINK, "#6a4fb0"]),
};
export const DEFAULT_AURA = AURA.summary;

/** Night of the year: two colours taken from the photo itself, if it can be read. */
export function usePhotoAura(url: string | undefined): string[] | null {
  const [colors, setColors] = useState<string[] | null>(null);
  useEffect(() => {
    if (!url) return;
    let live = true;
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => {
      try {
        const c = document.createElement("canvas");
        c.width = c.height = 12;
        const x = c.getContext("2d", { willReadFrequently: true })!;
        x.drawImage(img, 0, 0, 12, 12);
        const d = x.getImageData(0, 0, 12, 12).data;
        let best = { score: -1, h: 0, s: 0 };
        let sr = 0, sg = 0, sb = 0;
        for (let i = 0; i < d.length; i += 4) {
          const [h, s, l] = hsl(d[i], d[i + 1], d[i + 2]);
          sr += d[i]; sg += d[i + 1]; sb += d[i + 2];
          const score = s * Math.min(l, 1 - l); // vivid, not black or blown out
          if (score > best.score) best = { score, h, s };
        }
        const px = d.length / 4;
        const [ah, as] = hsl(sr / px, sg / px, sb / px);
        // Stage-light versions: saturated enough to glow, dark enough to sit under text
        const lit = (h: number, s: number, l: number) => `hsl(${Math.round(h)} ${Math.round(Math.max(45, s * 100))}% ${l}%)`;
        if (live) setColors([lit(best.h, best.s, 52), lit(ah, as, 38), lit((best.h + 40) % 360, best.s, 42)]);
      } catch {
        // A photo from a host without CORS can't be read; the fixed palette stays.
      }
    };
    img.src = url;
    return () => {
      live = false;
      img.onload = null;
    };
  }, [url]);
  return url ? colors : null;
}

function hsl(r: number, g: number, b: number): [number, number, number] {
  r /= 255; g /= 255; b /= 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b), l = (max + min) / 2;
  if (max === min) return [0, 0, l];
  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  const h = max === r ? (g - b) / d + (g < b ? 6 : 0) : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [h * 60, s, l];
}

/** Each field: where it sits, how big, how strong, and which drift it follows. */
const FIELDS = [
  { pos: "left-[-28%] top-[-32%] h-[78vmax] w-[92vmax]", alpha: 0.62, anim: "aura-a 17s" },
  { pos: "right-[-32%] bottom-[-36%] h-[80vmax] w-[96vmax]", alpha: 0.55, anim: "aura-b 20s" },
  { pos: "right-[-22%] top-[-24%] h-[58vmax] w-[66vmax]", alpha: 0.38, anim: "aura-c 14s" },
  { pos: "left-[-24%] bottom-[-28%] h-[60vmax] w-[70vmax]", alpha: 0.32, anim: "aura-d 18s" },
];

const KEYFRAMES = `
@keyframes aura-a { 0% { transform: translate3d(0,0,0) rotate(0deg) scale(1,1); opacity: .85 }
  50% { transform: translate3d(9vw,7vh,0) rotate(14deg) scale(1.16,.9); opacity: 1 }
  100% { transform: translate3d(-3vw,13vh,0) rotate(-6deg) scale(.94,1.1); opacity: .9 } }
@keyframes aura-b { 0% { transform: translate3d(0,0,0) rotate(0deg) scale(1,1); opacity: .9 }
  50% { transform: translate3d(-10vw,-6vh,0) rotate(-12deg) scale(.92,1.14); opacity: 1 }
  100% { transform: translate3d(-4vw,-12vh,0) rotate(8deg) scale(1.1,.95); opacity: .8 } }
@keyframes aura-c { 0% { transform: translate3d(0,0,0) rotate(0deg) scale(1); opacity: .7 }
  50% { transform: translate3d(-8vw,9vh,0) rotate(18deg) scale(1.2,.88); opacity: 1 }
  100% { transform: translate3d(-14vw,3vh,0) rotate(-10deg) scale(1); opacity: .75 } }
@keyframes aura-d { 0% { transform: translate3d(0,0,0) rotate(0deg) scale(1); opacity: .8 }
  50% { transform: translate3d(11vw,-8vh,0) rotate(-16deg) scale(.9,1.18); opacity: 1 }
  100% { transform: translate3d(5vw,-14vh,0) rotate(6deg) scale(1.12,.94); opacity: .7 } }
`;

/** A soft elliptical pool of light in currentColor, fading to nothing with no visible edge. */
const pool = "radial-gradient(closest-side, color-mix(in oklab, currentColor 88%, transparent) 0%, color-mix(in oklab, currentColor 46%, transparent) 42%, color-mix(in oklab, currentColor 14%, transparent) 70%, transparent 100%)";

export function WrappedAuraBackground({ theme, reduced, pulseKey }: { theme: AuraTheme; reduced: boolean; pulseKey: string }) {
  const fade = reduced ? undefined : "color 1.6s ease, background-color 1.6s ease, opacity 1.4s ease";
  const blend = theme.light ? "multiply" : "screen";
  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden" style={{ backgroundColor: theme.base, transition: fade }}>
      <style>{KEYFRAMES}</style>
      {/* The fields. Strength is set on this wrapper, so the drift below never restarts. */}
      <div className="absolute inset-0" style={{ opacity: theme.strength, transition: fade }}>
        {FIELDS.map((f, i) => (
          <div key={i} className={`absolute ${f.pos}`} style={{ mixBlendMode: blend, opacity: f.alpha }}>
            <div className="size-full will-change-transform"
              style={{ color: theme.colors[i % theme.colors.length], backgroundImage: pool, transition: fade, animation: reduced ? undefined : `${f.anim} ease-in-out infinite alternate`, animationDelay: `${-i * 3.7}s` }} />
          </div>
        ))}
      </div>
      {/* A swell of light as each slide's main reveal lands (once, about 1.2s in). */}
      {!reduced && (
        <motion.div key={pulseKey} className="absolute inset-0" style={{ color: theme.colors[0], backgroundImage: "radial-gradient(ellipse 75% 65% at 50% 42%, color-mix(in oklab, currentColor 40%, transparent), transparent 72%)", mixBlendMode: blend }}
          initial={{ opacity: 0 }} animate={{ opacity: [0, theme.strength * (theme.light ? 0.25 : 0.5), 0] }} transition={{ duration: 2.8, times: [0, 0.35, 1], delay: 1.2, ease: "easeInOut" }} />
      )}
      {/* Keeps the middle quiet for text, and the corners deep */}
      <div className="absolute inset-0" style={{ color: theme.base, transition: fade, backgroundImage: "radial-gradient(ellipse 52% 46% at 50% 50%, color-mix(in oklab, currentColor 42%, transparent) 0%, color-mix(in oklab, currentColor 14%, transparent) 60%, transparent 100%)" }} />
      <div className="absolute inset-0" style={{ color: theme.base, transition: fade, backgroundImage: "radial-gradient(ellipse 120% 110% at 50% 50%, transparent 62%, color-mix(in oklab, currentColor 50%, transparent) 100%)" }} />
    </div>
  );
}
