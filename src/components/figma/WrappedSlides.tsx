"use client";

/**
 * The Wrapped slides. Each one stages its own reveal with framer-motion (transforms and opacity
 * only), from one YearlyWrappedData. Slides whose data isn't there are left out by buildSlides.
 * With reduced motion, every slide shows its settled state at once.
 */
import { animate, motion, type Transition } from "framer-motion";
import { useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { MONTHS_LONG, parseDate } from "@/lib/util";
import type { YearlyWrappedData } from "@/lib/wrapped";
import { buildFingerprint, drawFingerprint, scoresFrom } from "@/lib/dnaArt";
import { axisPoint, constellation, CROWD_GRADE, crowdGrid, lineupTiers, seeded, summaryRows } from "@/lib/wrappedPosters";

export type Exportable = "crowd" | "fits" | "lineup" | "genres" | "dna";
export interface SlideDef {
  key: string;
  label: string;
  /** Background and text colour. */
  bg: string;
  ink: string;
  /** Playback length in ms (the final slide doesn't advance). */
  ms: number;
  /** Ambient light tint. */
  glow: [string, string];
  exportAs?: Exportable;
  wide?: boolean;
  render: (p: SlideProps) => ReactNode;
}
export interface SlideProps {
  reduced: boolean;
  ink: string;
}

const NIGHT = "#101924";
const ICE = "#b8eeef";
const SOFT = "#b7c8d2";
/** Display: Unbounded, wide and geometric; semi-bold for headlines. Long names wrap rather than clip. */
const face = "[font-family:var(--font-wrapped-display)] uppercase [overflow-wrap:anywhere] text-balance";
const display = `${face} font-semibold tracking-[-.005em]`;
/** Small kickers above a slide: Michroma, wide and mechanical, spaced out. */
const kicker = "[font-family:var(--font-wrapped-kicker)] font-normal uppercase";
/** The big reveals (numbers, years, names): the same face at its heaviest. */
const heavy = `${face} font-extrabold tracking-[-.02em]`;
/** Photo memories only (contact sheet, lookbook): Instrument Serif, with its real italic. */
const editorial = "[font-family:var(--font-wrapped-serif)] font-normal tracking-[-.012em]";
const ease = [0.2, 0.7, 0.2, 1] as const;
const n = (x: number) => x.toLocaleString("en-GB");
const plural = (x: number, one: string, many = `${one}s`) => `${n(x)} ${x === 1 ? one : many}`;

/** A transition that starts at `at` seconds, or at once with reduced motion. */
const at = (reduced: boolean, delay: number, t: Transition = {}): Transition => (reduced ? { duration: 0 } : { duration: 0.7, ease, ...t, delay });
const hidden = (reduced: boolean, from: Record<string, number | string>) => (reduced ? false : from);

/**
 * Words that come in one after another. "rise" lifts them (the serif memories); "tech" wipes each
 * word in from the left while its tracking closes up (the wide display lines).
 */
function Words({ text, reduced, delay = 0, step = 0.09, className = "", style, variant = "tech" }: { text: string; reduced: boolean; delay?: number; step?: number; className?: string; style?: CSSProperties; variant?: "tech" | "rise" }) {
  const from: Record<string, string | number> = variant === "rise" ? { y: "105%", opacity: 0 } : { clipPath: "inset(0 100% 0 0)", x: "-0.3em", opacity: 0 };
  const to = variant === "rise" ? { y: 0, opacity: 1 } : { clipPath: "inset(0 0% 0 0)", x: 0, opacity: 1 };
  return (
    <span className={className} style={style} aria-label={text}>
      {text.split(" ").map((word, i, all) => (
        <span key={i} aria-hidden="true" className="inline-block overflow-hidden pb-[.08em] align-bottom" style={{ marginRight: i < all.length - 1 ? "0.3em" : undefined }}>
          <motion.span className="inline-block" initial={hidden(reduced, from)} animate={to} transition={at(reduced, delay + i * step, { duration: variant === "rise" ? 0.6 : 0.75 })}>
            {word}
          </motion.span>
        </span>
      ))}
    </span>
  );
}

/** A thin band of light that sweeps once across a display line, like a scanner. Purely decorative. */
function Scan({ reduced, delay }: { reduced: boolean; delay: number }) {
  if (reduced) return null;
  return (
    <span aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
      <motion.span className="absolute inset-y-0 left-0 w-[22%] bg-[linear-gradient(90deg,transparent,#b8eeef40,transparent)] mix-blend-screen"
        initial={{ x: "-120%", opacity: 0 }} animate={{ x: "560%", opacity: [0, 1, 1, 0] }} transition={{ duration: 1.1, delay, ease: [0.4, 0, 0.2, 1], times: [0, 0.15, 0.8, 1] }} />
    </span>
  );
}

/** Characters that start spread out and draw together. Transforms only, on one line that never wraps. */
function Converge({ text, reduced, delay, duration = 1.6, spread = 0.4 }: { text: string; reduced: boolean; delay: number; duration?: number; spread?: number }) {
  const chars = [...text];
  const mid = (chars.length - 1) / 2;
  return (
    <span className="inline-block whitespace-nowrap" aria-label={text}>
      {chars.map((ch, i) => (
        <motion.span key={i} aria-hidden="true" className="inline-block" initial={hidden(reduced, { x: `${(i - mid) * spread}em`, opacity: 0 })} animate={{ x: 0, opacity: 1 }} transition={at(reduced, delay + Math.abs(i - mid) * 0.05, { duration })}>
          {ch}
        </motion.span>
      ))}
    </span>
  );
}

/** A number that runs up to its value. Writes to the DOM directly, so it doesn't re-render each frame. */
function Count({ to, reduced, delay = 0, duration = 1.3 }: { to: number; reduced: boolean; delay?: number; duration?: number }) {
  const ref = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (reduced) {
      el.textContent = n(to);
      return;
    }
    el.textContent = "0";
    const c = animate(0, to, { duration, delay, ease: [0.16, 1, 0.3, 1], onUpdate: (v) => (el.textContent = n(Math.round(v))) });
    return () => c.stop();
  }, [to, reduced, delay, duration]);
  return <span ref={ref} className="tabular-nums">{n(to)}</span>;
}

/* ================================================================== slides */

function Opening({ w, reduced }: { w: YearlyWrappedData } & SlideProps) {
  return (
    <div className="relative flex flex-col items-center text-center">
      <motion.p className={`${kicker} text-[12px] tracking-[.32em] text-[#b8eeef]`} initial={hidden(reduced, { opacity: 0, letterSpacing: "0.8em" })} animate={{ opacity: 1, letterSpacing: "0.32em" }} transition={at(reduced, 0.5, { duration: 1.2 })}>
        Your
      </motion.p>
      <motion.h2 className={`${heavy} relative mt-3 whitespace-nowrap text-[clamp(60px,17vw,132px)] leading-[1]`} initial={hidden(reduced, { scale: 0.9 })} animate={{ scale: 1 }} transition={at(reduced, 0.9, { duration: 1.8 })}>
        <Converge text={String(w.year)} reduced={reduced} delay={0.9} />
        <Scan reduced={reduced} delay={2.6} />
      </motion.h2>
      <p className={`${display} mt-4 text-[clamp(16px,4.4vw,24px)] leading-tight`}>
        <Words text="in live music" reduced={reduced} delay={2} />
      </p>
      <motion.p className="mt-6 max-w-[380px] text-[15px] leading-relaxed" style={{ color: SOFT }} initial={hidden(reduced, { opacity: 0 })} animate={{ opacity: 1 }} transition={at(reduced, 3, { duration: 1 })}>
        Every great year has a soundtrack. Yours happened live.
      </motion.p>
    </div>
  );
}

function Total({ w, reduced }: { w: YearlyWrappedData } & SlideProps) {
  const diff = w.previousShows !== null ? w.shows - w.previousShows : null;
  return (
    <div className="relative flex flex-col items-center text-center">
      <p className={`${display} text-[clamp(18px,5vw,28px)] leading-none`}><Words text="You showed up." reduced={reduced} /></p>
      <motion.strong className={`${heavy} relative mt-4 block overflow-hidden text-[clamp(84px,26vw,180px)] leading-[1]`} initial={hidden(reduced, { scale: 0.3, opacity: 0 })}
        animate={reduced ? { scale: 1, opacity: 1 } : { scale: [0.3, 0.55, 1.18, 1], opacity: [0, 1, 1, 1] }} transition={reduced ? { duration: 0 } : { duration: 2.2, times: [0, 0.15, 0.75, 1], ease: "easeOut", delay: 0.7 }}>
        <Count to={w.shows} reduced={reduced} delay={0.9} duration={1.4} />
        <Scan reduced={reduced} delay={2.9} />
      </motion.strong>
      <p className={`${display} mt-3 text-[clamp(20px,5.5vw,32px)] leading-none`}><Words text={w.shows === 1 ? "time." : "times."} reduced={reduced} delay={2.4} /></p>
      {w.breakdown && (
        <ul className="mt-7 flex flex-wrap justify-center gap-2">
          {w.breakdown.map((b, i) => (
            <motion.li key={b.type} className="rounded-full px-3.5 py-1.5 font-strong text-[13px] font-bold ring-1 ring-[#f0f5f455]" initial={hidden(reduced, { opacity: 0, y: 14, scale: 0.8 })} animate={{ opacity: 1, y: 0, scale: 1 }} transition={at(reduced, 3 + i * 0.18)}>
              {n(b.count)} {b.count === 1 ? b.label.toLowerCase() : `${b.label.toLowerCase()}s`}
            </motion.li>
          ))}
        </ul>
      )}
      {diff !== null && (
        <motion.p className="mt-5 text-[14px]" style={{ color: SOFT }} initial={hidden(reduced, { opacity: 0 })} animate={{ opacity: 1 }} transition={at(reduced, 3.8)}>
          {diff > 0 ? `${plural(diff, "show")} more than ${w.base.previous?.scope}.` : diff < 0 ? `${plural(-diff, "show")} fewer than ${w.base.previous?.scope}.` : `The same as ${w.base.previous?.scope}.`}
        </motion.p>
      )}
    </div>
  );
}

/** Timing for a contact sheet with n photos (s). The lookbook starts after its opening line. */
export function sheetTiming(count: number, kind: "crowd" | "fits") {
  const start = kind === "crowd" ? 0.6 : 0.9;
  const step = kind === "crowd" ? Math.min(0.42, Math.max(0.22, 3.6 / count)) : Math.min(0.55, Math.max(0.3, 3.2 / count));
  const zoom = start + count * step + 0.2;
  return { start, step, zoom, head: zoom + 0.9, total: zoom + 0.9 + 2.8 };
}

/** Grain for the photo slides: a tiny tiled noise, multiplied in very lightly. */
const GRAIN = "[background-image:url('data:image/svg+xml;utf8,<svg xmlns=%22http://www.w3.org/2000/svg%22 width=%22160%22 height=%22160%22><filter id=%22n%22><feTurbulence type=%22fractalNoise%22 baseFrequency=%22.9%22 numOctaves=%222%22/></filter><rect width=%22100%25%22 height=%22100%25%22 filter=%22url(%23n)%22/></svg>')]";
const OFF_WHITE = "#f1ede4";
const shortDate = (d: string) => parseDate(d).toLocaleDateString("en-GB", { day: "numeric", month: "short" });

function Crowd({ w, reduced }: { w: YearlyWrappedData } & SlideProps) {
  const photos = w.crowd!.photos;
  const t = sheetTiming(photos.length, "crowd");
  const { cols, rows } = crowdGrid(photos.length, "wide");
  // Keep the whole sheet between the controls: frames are 3:2, so the height left for them sets the width
  const fit = `calc((100dvh - ${330 + rows * 18}px) * ${((1.5 * cols) / rows).toFixed(3)} + ${(cols - 1) * 4 + 40}px)`;
  return (
    <div className="relative flex h-full w-full flex-col items-center justify-center">
      <motion.div className="relative w-full rounded-[3px] bg-black px-5 pt-7 pb-6 shadow-[0_40px_90px_#000c]" style={{ transformOrigin: "50% 45%", maxWidth: fit }}
        initial={hidden(reduced, { scale: 1.07 })} animate={{ scale: 1 }} transition={at(reduced, t.zoom, { duration: 1.6, ease: [0.3, 0, 0.2, 1] })}>
        {/* Discreet sprocket rows */}
        <div aria-hidden="true" className="absolute inset-x-5 top-2.5 h-1.5 bg-[repeating-linear-gradient(90deg,#151515_0_8px,transparent_8px_18px)]" />
        <div aria-hidden="true" className="absolute inset-x-5 bottom-2 h-1.5 bg-[repeating-linear-gradient(90deg,#151515_0_8px,transparent_8px_18px)]" />
        <ul className="grid gap-x-[6px] gap-y-[4px]" style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }}>
          {photos.map((p, i) => (
            <motion.li key={p.id} className="relative" initial={hidden(reduced, { opacity: 0, scale: 1.08 })}
              animate={{ opacity: 1, scale: 1 }} transition={at(reduced, t.start + i * t.step, { duration: 0.7, ease: [0.25, 0.1, 0.25, 1] })}>
              <div className="relative aspect-[3/2] overflow-hidden border border-black bg-[#0a0a0a]">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={p.url} alt={`${p.show}, ${p.date}`} className="size-full object-cover" style={{ filter: CROWD_GRADE }} draggable={false} />
                {/* Muted 35mm film: lifted shadows, a little midtone warmth (soft-light leaves the brightest lights alone), fine grain */}
                <div aria-hidden="true" className="pointer-events-none absolute inset-0 bg-[#15120f] opacity-60 mix-blend-lighten" />
                <div aria-hidden="true" className="pointer-events-none absolute inset-0 bg-[#ffb47a] opacity-[.1] mix-blend-soft-light" />
                <div aria-hidden="true" className={`pointer-events-none absolute inset-0 opacity-[.1] mix-blend-overlay ${GRAIN}`} />
              </div>
              {/* Frame number and date sit together under their own frame */}
              <span aria-hidden="true" className="mt-1 flex gap-2 truncate font-strong text-[9px] leading-none font-bold tracking-[.12em]" style={{ color: `${OFF_WHITE}73` }}>
                <span style={{ color: `${OFF_WHITE}b3` }}>{String(i + 1).padStart(2, "0")}</span>
                <span className="truncate">{shortDate(p.date).toUpperCase()}</span>
              </span>
            </motion.li>
          ))}
        </ul>
        <div aria-hidden="true" className={`pointer-events-none absolute inset-0 opacity-[.07] mix-blend-overlay ${GRAIN}`} />
      </motion.div>
      <motion.div className="mt-6 text-center" initial={hidden(reduced, { opacity: 0, y: 14 })} animate={{ opacity: 1, y: 0 }} transition={at(reduced, t.head)}>
        <h2 className={`${display} text-[clamp(20px,5.4vw,34px)] leading-tight`} style={{ color: OFF_WHITE }}><Words text={`${w.year}, in the crowd.`} reduced={reduced} delay={t.head} /></h2>
        <motion.p className="mt-2 font-strong text-[11px] font-bold tracking-[.18em] uppercase" style={{ color: `${OFF_WHITE}99` }} initial={hidden(reduced, { opacity: 0 })} animate={{ opacity: 1 }} transition={at(reduced, t.head + 0.7)}>{plural(w.shows, "show")}. Countless memories.</motion.p>
      </motion.div>
    </div>
  );
}

/**
 * The lookbook: a white magazine page. Small, equal 3:4 photos in three columns (a short last
 * row is centred), a sequence number under each, and quiet black type. Photos keep their own colours.
 */
function Fits({ w, reduced }: { w: YearlyWrappedData } & SlideProps) {
  const photos = w.fits!.photos;
  const t = sheetTiming(photos.length, "fits");
  const rows = Math.ceil(photos.length / 3);
  // Small tiles: at most 132px wide, and never taller than the page allows
  const tile = `min(132px, calc((100dvh - ${360 + rows * 30}px) / ${rows} * .75))`;
  return (
    <div className="relative flex h-full w-full flex-col items-center justify-center text-[#111111]">
      <motion.p className="font-strong text-[10px] font-bold tracking-[.32em] uppercase" initial={hidden(reduced, { opacity: 0 })} animate={{ opacity: 1 }} transition={at(reduced, 0.2, { duration: 0.8 })}>
        Afterset / {w.year}
      </motion.p>
      <ul className="mt-10 flex flex-wrap justify-center gap-x-4 gap-y-5" style={{ width: `calc(${tile} * 3 + 2rem)` }}>
        {photos.map((p, i) => (
          <motion.li key={p.id} style={{ width: tile }} initial={hidden(reduced, { opacity: 0 })} animate={{ opacity: 1 }} transition={at(reduced, t.start + i * t.step, { duration: 0.9, ease: "easeOut" })}>
            <div className="aspect-[3/4] overflow-hidden bg-[#f2f2f2]">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={p.url} alt={`Outfit at ${p.show}, ${p.date}`} className="size-full object-cover object-[50%_30%]" draggable={false} />
            </div>
            <span aria-hidden="true" className="mt-1.5 block text-center font-strong text-[9px] leading-none font-bold tracking-[.18em] text-[#111111b3]">{String(i + 1).padStart(2, "0")}</span>
          </motion.li>
        ))}
      </ul>
      <motion.div className="mt-10 text-center" initial={hidden(reduced, { opacity: 0 })} animate={{ opacity: 1 }} transition={at(reduced, t.head, { duration: 1 })}>
        <h2 className={`${editorial} text-[clamp(28px,6vw,42px)] leading-none tracking-[.02em] uppercase`}>{w.year}, in fits.</h2>
        <p className="mt-3 font-strong text-[10px] font-bold tracking-[.3em] text-[#111111a6] uppercase">A year of showing up in style.</p>
      </motion.div>
    </div>
  );
}

function Lineup({ w, reduced, username }: { w: YearlyWrappedData; username: string } & SlideProps) {
  const { head, second, rest } = lineupTiers(w);
  const restAt = 0.9, secondAt = restAt + Math.min(rest.length, 14) * 0.07 + 0.4, headAt = secondAt + second.length * 0.35 + 0.5;
  return (
    <div className="relative flex flex-col items-center text-center">
      <motion.p className={`${kicker} text-[10px] tracking-[.24em] text-[#b8eeef]`} initial={hidden(reduced, { opacity: 0 })} animate={{ opacity: 1 }} transition={at(reduced, 0.1)}>@{username} presents</motion.p>
      <p className={`${display} mt-2 text-[clamp(14px,3.8vw,20px)] leading-snug`}><Words text={w.repeats ? "The artists you kept coming back to." : `Your ${w.year} lineup.`} reduced={reduced} delay={0.2} /></p>
      {/* Headliner sits on top of the poster but lands last */}
      {head && (
        <motion.div className="mt-6" initial={hidden(reduced, { opacity: 0, scale: 1.4 })} animate={{ opacity: 1, scale: 1 }} transition={at(reduced, headAt, { duration: 0.9 })}>
          <strong className={`${heavy} block text-[clamp(28px,8vw,58px)] leading-[1.05]`}>{head.artist.name}</strong>
          <span className="mt-2 block font-strong text-[15px] font-bold tracking-[.2em] text-[#b8eeef] uppercase">{head.count} {head.count === 1 ? "time" : "times"}</span>
        </motion.div>
      )}
      <div className="mt-5 space-y-1">
        {second.map((a, i) => (
          <motion.p key={a.artist.id} className={`${display} text-[clamp(17px,4.6vw,28px)] leading-tight`} initial={hidden(reduced, { opacity: 0, y: 24 })} animate={{ opacity: 1, y: 0 }} transition={at(reduced, secondAt + i * 0.35)}>
            {a.artist.name}{a.count > 1 && <span className="ml-2 align-middle font-strong text-[13px] tracking-normal opacity-70">×{a.count}</span>}
          </motion.p>
        ))}
      </div>
      {rest.length > 0 && (
        <p className="mt-4 max-w-[520px] font-heavy text-[clamp(13px,3.6vw,17px)] leading-relaxed font-extrabold tracking-[.02em] uppercase" style={{ color: SOFT }}>
          {rest.map((a, i) => (
            <motion.span key={a.artist.id} className="inline-block" initial={hidden(reduced, { opacity: 0, y: 8 })} animate={{ opacity: 1, y: 0 }} transition={at(reduced, restAt + Math.min(i, 14) * 0.07, { duration: 0.4 })}>
              {a.artist.name}{i < rest.length - 1 && <span className="mx-2 opacity-50">·</span>}
            </motion.span>
          ))}
        </p>
      )}
    </div>
  );
}

function Discoveries({ w, reduced }: { w: YearlyWrappedData } & SlideProps) {
  const names = w.newArtists.slice(0, 28);
  const rand = useMemo(() => seeded(w.year + w.newArtists.length), [w.year, w.newArtists.length]);
  const from = useMemo(() => names.map(() => ({ x: (rand() - 0.5) * 340, y: -260 - rand() * 220, r: (rand() - 0.5) * 50 })), [names, rand]);
  return (
    <div className="relative flex flex-col">
      <p className={`${display} text-[clamp(18px,5vw,30px)] leading-[1.25]`}><Words text="New sounds." reduced={reduced} /><br /><span className="text-[#b8eeef]"><Words text="New obsessions." reduced={reduced} delay={0.5} /></span></p>
      <ul className="mt-6 flex flex-wrap gap-1.5">
        {names.map((a, i) => (
          <motion.li key={a.id} className="rounded-full px-3 py-1.5 font-strong text-[13px] font-bold ring-[1.5px] ring-current" initial={hidden(reduced, { opacity: 0, ...from[i], rotate: from[i].r })}
            animate={{ opacity: 1, x: 0, y: 0, rotate: 0 }} transition={reduced ? { duration: 0 } : { type: "spring", stiffness: 120, damping: 16, delay: 1.1 + i * 0.06 }}>
            {a.name}
          </motion.li>
        ))}
        {w.newArtists.length > names.length && <li className="px-2 py-1.5 font-strong text-[13px] font-bold" style={{ color: SOFT }}>+{w.newArtists.length - names.length} more</li>}
      </ul>
      <motion.div className="mt-7" initial={hidden(reduced, { opacity: 0, y: 20 })} animate={{ opacity: 1, y: 0 }} transition={at(reduced, 1.6 + names.length * 0.06)}>
        <strong className={`${heavy} block text-[clamp(32px,9vw,64px)] leading-[1.05]`}><Count to={w.newArtists.length} reduced={reduced} delay={1.7 + names.length * 0.06} /> new {w.newArtists.length === 1 ? "artist" : "artists"}.</strong>
        <p className="mt-2 text-[13px]" style={{ color: SOFT }}>{w.firstLoggedYear ? "Your first year in the diary, so every artist is new to it." : "First time in your logged history."}</p>
      </motion.div>
    </div>
  );
}

function Genres({ w, reduced }: { w: YearlyWrappedData } & SlideProps) {
  const clusters = useMemo(() => constellation(w, 80), [w]);
  const g = w.genres!;
  const head = g.evenness >= 0.75 ? "Your year had range." : `${g.slices[0].genre} had your heart.`;
  return (
    <div className="relative flex flex-col">
      <p className={`${display} text-[clamp(18px,5vw,30px)] leading-[1.2]`}><Words text={head} reduced={reduced} delay={3.2} /></p>
      <div className="relative mt-4 aspect-square w-full max-w-[min(460px,calc(100dvh-380px))] self-center">
        <svg viewBox="0 0 100 100" className="absolute inset-0 size-full overflow-visible" aria-hidden="true">
          {clusters.map((c, ci) =>
            c.dots.map((d, di) => (
              <motion.circle key={`${ci}-${di}`} r={ci === 0 ? 1.25 : 1} fill={c.colour} initial={hidden(reduced, { cx: d.from.x * 100, cy: d.from.y * 100, opacity: 0 })}
                animate={{ cx: d.x * 100, cy: d.y * 100, opacity: ci === 0 ? 1 : 0.85 }} transition={reduced ? { duration: 0 } : { opacity: { duration: 0.4, delay: 0.2 + di * 0.01 }, cx: { duration: 1.8, ease, delay: 1 + ci * 0.15 }, cy: { duration: 1.8, ease, delay: 1 + ci * 0.15 } }} />
            )),
          )}
        </svg>
        {clusters.map((c, i) => (
          <motion.span key={c.label} className="absolute -translate-x-1/2 text-center font-strong leading-tight font-bold whitespace-nowrap" style={{ left: `${c.cx * 100}%`, top: `${(c.cy + c.r) * 100 + 2}%`, fontSize: i === 0 ? 17 : 12 }}
            initial={hidden(reduced, { opacity: 0, y: 6 })} animate={{ opacity: 1, y: 0 }} transition={at(reduced, 2.8 + i * 0.12)}>
            {c.label}<span className="block text-[11px] opacity-70">{Math.round(c.share * 100)}%</span>
          </motion.span>
        ))}
      </div>
      <motion.p className="mt-10 text-[12px]" style={{ color: SOFT }} initial={hidden(reduced, { opacity: 0 })} animate={{ opacity: 1 }} transition={at(reduced, 3.6)}>
        Each dot is a set you saw. Shares are of {plural(g.knownSets, "set")} with a known genre{g.unknownSets ? `; ${plural(g.unknownSets, "set")} had none and aren’t counted` : ""}.
      </motion.p>
    </div>
  );
}

function Places({ w, reduced }: { w: YearlyWrappedData } & SlideProps) {
  const p = w.places!;
  const cities = p.cities.filter((c) => c.lat || c.lng).slice(0, 12);
  // Fit the cities into the map box, keeping shape (longitude scaled by latitude)
  const pts = useMemo(() => {
    if (!cities.length) return [];
    const k = Math.cos((cities.reduce((s, c) => s + c.lat, 0) / cities.length) * (Math.PI / 180));
    const xs = cities.map((c) => c.lng * k), ys = cities.map((c) => -c.lat);
    const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
    const span = Math.max(x1 - x0, (y1 - y0) * 1.8, 1e-6);
    // x in 0–100, y in 0–55 (the map's viewBox); the 1.8 above keeps y inside it
    return cities.map((c, i) => ({ c, x: 50 + ((xs[i] - (x0 + x1) / 2) / span) * 80, y: 27.5 + ((ys[i] - (y0 + y1) / 2) / span) * 80 }));
  }, [cities]);
  // Order of first visit, for the lights and the motif line
  const firstVisit = (city: string) => w.facts.entries.find((e) => e.place.city === city)?.event.startDate ?? "";
  const order = [...pts].sort((a, b) => firstVisit(a.c.city).localeCompare(firstVisit(b.c.city)));
  const lightAt = (i: number) => 0.8 + i * 0.32;
  const stampAt = lightAt(order.length) + 0.4;
  const cols = order.length <= 4 ? 2 : 3;
  return (
    <div className="relative flex h-full flex-col">
      <div className="relative h-[42%] min-h-[180px] w-full">
        <svg viewBox="0 0 100 55" preserveAspectRatio="none" className="absolute inset-0 size-full" aria-hidden="true">
          {[10, 20, 30, 40, 50].map((y) => <line key={y} x1="0" x2="100" y1={y} y2={y} stroke="currentColor" strokeOpacity=".06" strokeWidth=".2" />)}
          {order.length > 1 && (
            <motion.polyline points={order.map((q) => `${q.x},${q.y}`).join(" ")} fill="none" stroke={ICE} strokeOpacity=".45" strokeWidth=".35" strokeDasharray="1 1.2"
              initial={hidden(reduced, { pathLength: 0 })} animate={{ pathLength: 1 }} transition={at(reduced, 0.9, { duration: order.length * 0.32, ease: "linear" })} />
          )}
        </svg>
        {order.map((q, i) => (
          <motion.span key={q.c.city + q.c.code} className="absolute size-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-[#b8eeef] shadow-[0_0_18px_6px_#b8eeef88]" style={{ left: `${q.x}%`, top: `${(q.y / 55) * 100}%` }}
            initial={hidden(reduced, { scale: 0, opacity: 0 })} animate={{ scale: [0, 1.8, 1], opacity: 1 }} transition={reduced ? { duration: 0 } : { duration: 0.6, delay: lightAt(i) }} />
        ))}
      </div>
      <ul className="mt-4 grid gap-2" style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }}>
        {order.map((q, i) => (
          <motion.li key={q.c.city + q.c.code} className="rounded-[8px] border-2 border-dashed px-2.5 py-2 text-center" style={{ borderColor: `${ICE}99`, color: ICE }}
            initial={hidden(reduced, { opacity: 0, scale: 1.6, rotate: (i % 3) * 6 - 6 })} animate={{ opacity: 1, scale: 1, rotate: (i % 3) * 3 - 3 }} transition={reduced ? { duration: 0 } : { type: "spring", stiffness: 260, damping: 18, delay: stampAt + i * 0.12 }}>
            <span className="block truncate font-heavy text-[13px] leading-tight font-extrabold uppercase">{q.c.city}</span>
            <span className="block font-strong text-[9px] font-bold tracking-[.12em] uppercase opacity-80">{q.c.code !== "XX" ? q.c.code : ""} · {plural(q.c.count, "show")}</span>
          </motion.li>
        ))}
      </ul>
      <motion.div className="mt-auto pt-5" initial={hidden(reduced, { opacity: 0, y: 16 })} animate={{ opacity: 1, y: 0 }} transition={at(reduced, stampAt + order.length * 0.12 + 0.3)}>
        <p className={`${kicker} text-[10px] tracking-[.18em]`} style={{ color: SOFT }}>You followed the music.</p>
        <h2 className={`${display} mt-2 text-[clamp(22px,6vw,36px)] leading-[1.15]`}>{plural(p.cities.length, "city", "cities")}. {plural(p.countries.length, "country", "countries")}.</h2>
        {p.topCity && <p className="mt-2 text-[13px]" style={{ color: SOFT }}>Most nights out: {p.topCity.city}, {plural(p.topCity.count, "show")}. Every city is stamped in your concert passport.</p>}
      </motion.div>
    </div>
  );
}

const BANDS = ["#36abab", "#4a72d0", "#c4568c", "#d07f35", "#7f9f32", "#b8eeef"];
function Festivals({ w, reduced }: { w: YearlyWrappedData } & SlideProps) {
  const list = w.festivals.slice(0, 8);
  return (
    <div className="relative flex flex-col">
      <p className={`${kicker} text-[10px] tracking-[.18em]`} style={{ color: SOFT }}>Festival season</p>
      <div className="relative mt-6 h-[min(46vh,360px)] w-full">
        {list.map((f, i) => {
          const rot = ((i * 37) % 13) - 6;
          return (
            <motion.div key={f.attendanceId} className="absolute inset-x-[6%] flex h-[54px] items-center justify-between rounded-[10px] px-4 shadow-[0_8px_24px_#0007]"
              style={{ bottom: `${i * 11}%`, background: `repeating-linear-gradient(115deg, ${BANDS[i % BANDS.length]} 0 14px, ${BANDS[i % BANDS.length]}dd 14px 28px)`, color: NIGHT, zIndex: i }}
              initial={hidden(reduced, { y: -520, rotate: rot * 4, opacity: 0 })} animate={{ y: 0, rotate: rot, opacity: 1 }} transition={reduced ? { duration: 0 } : { type: "spring", stiffness: 140, damping: 15, delay: 0.6 + i * 0.5 }}>
              <span className="truncate font-heavy text-[17px] font-extrabold tracking-[-.02em] uppercase">{f.brand}</span>
              <span className="ml-3 shrink-0 rounded-full bg-[#101924] px-2.5 py-1 font-strong text-[11px] font-bold text-[#f0f5f4]">{f.year}{f.repeat ? " · again" : ""}</span>
            </motion.div>
          );
        })}
      </div>
      <motion.div className="mt-12" initial={hidden(reduced, { opacity: 0, y: 16 })} animate={{ opacity: 1, y: 0 }} transition={at(reduced, 0.9 + list.length * 0.5)}>
        <h2 className={`${heavy} text-[clamp(30px,8.5vw,56px)] leading-[1.05]`}><Count to={w.festivals.length} reduced={reduced} delay={0.9 + list.length * 0.5} /> {w.festivals.length === 1 ? "festival" : "festivals"}.</h2>
        <p className="mt-2 text-[13px]" style={{ color: SOFT }}>{w.festivals.some((f) => f.repeat) ? "Some old friends among them. " : ""}Each wristband joins your collection.</p>
      </motion.div>
    </div>
  );
}

function Months({ w, reduced }: { w: YearlyWrappedData } & SlideProps) {
  const m = w.months!;
  const entries = w.facts.entries;
  const step = Math.min(0.18, 2.4 / Math.max(1, entries.length));
  const doneAt = 0.8 + entries.length * step;
  const tied = m.busiest.length > 1;
  return (
    <div className="relative flex flex-col">
      <div className="flex h-[min(38vh,260px)] items-end gap-1.5" aria-hidden="true">
        {Array.from({ length: 12 }, (_, month) => {
          const mine = entries.map((e, i) => ({ e, i })).filter(({ e }) => parseDate(e.event.startDate).getMonth() === month);
          const hot = m.busiest.includes(month);
          return (
            <motion.div key={month} className="flex h-full flex-1 flex-col items-center justify-end gap-[3px]" initial={false} animate={hot && !reduced ? { scale: [1, 1, 1.12, 1.06] } : {}} transition={{ duration: 1, times: [0, 0.4, 0.8, 1], delay: doneAt }} style={{ transformOrigin: "50% 100%" }}>
              {mine.map(({ i }) => (
                <motion.span key={i} className="block aspect-square w-full max-w-[22px] rounded-full" style={{ background: hot ? ICE : "#f0f5f4" }}
                  initial={hidden(reduced, { opacity: 0, scale: 0 })} animate={{ opacity: hot ? 1 : 0.5, scale: 1 }} transition={at(reduced, 0.8 + i * step, { duration: 0.35 })} />
              ))}
              <span className={`mt-1 text-[11px] font-bold ${hot ? "text-[#b8eeef]" : "opacity-60"}`}>{MONTHS_LONG[month][0]}</span>
            </motion.div>
          );
        })}
      </div>
      <motion.div className="mt-8" initial={hidden(reduced, { opacity: 0, y: 18 })} animate={{ opacity: 1, y: 0 }} transition={at(reduced, doneAt + 0.5)}>
        <h2 className={`${display} text-[clamp(24px,6.6vw,42px)] leading-[1.12]`}>{tied ? `${m.label}, tied.` : `${m.label} was your era.`}</h2>
        <p className={`${display} mt-3 text-[clamp(15px,4.2vw,22px)] leading-none text-[#b8eeef]`}><Count to={m.max} reduced={reduced} delay={doneAt + 0.6} duration={0.8} /> {m.max === 1 ? "night" : "nights"} out{tied ? " each" : ""}.</p>
      </motion.div>
    </div>
  );
}

function Night({ w, reduced }: { w: YearlyWrappedData } & SlideProps) {
  const x = w.night!;
  const e = x.entry;
  const name = e.artists[0]?.name && e.event.type !== "festival" ? e.artists[0].name : e.event.name;
  const date = parseDate(e.event.startDate).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });
  return (
    <div className="relative flex flex-col">
      <p className={`${display} text-[clamp(14px,3.8vw,20px)] leading-snug`}><Words text="One night stood above the rest." reduced={reduced} step={0.06} /></p>
      <div className="relative mt-5 aspect-[4/3] w-full overflow-hidden rounded-[14px] bg-black">
        {x.photo ? (
          <motion.img src={x.photo} alt={`${name}, ${date}`} className="size-full object-cover" draggable={false}
            initial={hidden(reduced, { clipPath: "circle(0% at 50% 45%)", scale: 1.15, filter: "brightness(.3)" })} animate={{ clipPath: "circle(80% at 50% 45%)", scale: 1, filter: "brightness(1)" }} transition={at(reduced, 1, { duration: 2.4, ease: [0.25, 0.1, 0.2, 1] })} />
        ) : (
          <motion.div aria-hidden="true" className="size-full" style={{ background: "radial-gradient(60% 80% at 50% 0%, #b8eeefaa 0%, transparent 60%), radial-gradient(40% 60% at 20% 10%, #4a72d099 0%, transparent 70%), radial-gradient(40% 60% at 80% 10%, #c4568c88 0%, transparent 70%), #05080c" }}
            initial={hidden(reduced, { opacity: 0 })} animate={{ opacity: 1 }} transition={at(reduced, 1, { duration: 2 })} />
        )}
      </div>
      <motion.h2 className={`${heavy} mt-5 text-[clamp(26px,7.5vw,52px)] leading-[1.05]`} initial={hidden(reduced, { opacity: 0, clipPath: "inset(0 100% 0 0)", x: -24 })} animate={{ opacity: 1, clipPath: "inset(0 0% 0 0)", x: 0 }} transition={at(reduced, 2.6, { duration: 0.9 })}>{name}</motion.h2>
      <motion.p className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-[14px]" style={{ color: SOFT }} initial={hidden(reduced, { opacity: 0 })} animate={{ opacity: 1 }} transition={at(reduced, 3.4)}>
        <span>{[e.venue?.name, e.place.city].filter(Boolean).join(", ")}</span>
        <span>{date}</span>
        {x.rating ? <span className="text-[#b8eeef]" aria-label={`Rated ${x.rating} out of 5`}>{"★".repeat(Math.floor(x.rating))}{x.rating % 1 ? "½" : ""}</span> : x.liked ? <span className="text-[#f6b4c8]">♥ a favourite</span> : null}
      </motion.p>
    </div>
  );
}

/** How long the fingerprint takes to grow, and when the rest of the DNA slide follows it. */
export const DNA_ART_MS = 4600;
const DNA_ART_DELAY = 0.4;

/** The fingerprint on a canvas: drawn by a rAF loop (no React renders per frame), settling on the exact poster image. */
function Fingerprint({ dims, reduced }: { dims: { key: string; value: number }[]; reduced: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const fp = useMemo(() => buildFingerprint(scoresFrom(dims)), [dims]);
  useEffect(() => {
    const cv = ref.current;
    if (!cv) return;
    const size = cv.clientWidth || 360;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    cv.width = cv.height = Math.round(size * dpr);
    const ctx = cv.getContext("2d")!;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const draw = (p: number) => {
      ctx.clearRect(0, 0, size, size);
      drawFingerprint(ctx, fp, size / 2, size / 2, size, p);
    };
    if (reduced) {
      draw(1);
      return;
    }
    let raf = 0;
    const t0 = performance.now() + DNA_ART_DELAY * 1000;
    const tick = (now: number) => {
      const p = Math.max(0, Math.min(1, (now - t0) / DNA_ART_MS));
      draw(p);
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [fp, reduced]);
  return <canvas ref={ref} className="size-full" aria-hidden="true" />;
}

function DnaSlide({ w, reduced }: { w: YearlyWrappedData } & SlideProps) {
  const dna = w.dna;
  const dims = dna.dimensions;
  const pt = (i: number, v: number) => axisPoint(i, v).map((c) => c * 100) as [number, number];
  const poly = (v: (i: number) => number) => dims.map((_, i) => pt(i, v(i)).join(",")).join(" ");
  const name = dna.archetype?.name ?? "Still forming";
  const nameAt = DNA_ART_DELAY + DNA_ART_MS / 1000 + 0.2;
  const chartAt = nameAt + 0.9;
  return (
    <div className="relative flex flex-col">
      <motion.p className={`${kicker} text-[10px] tracking-[.18em] text-[#b8eeef]`} initial={hidden(reduced, { opacity: 0 })} animate={{ opacity: 1 }} transition={at(reduced, 0.1)}>Your {w.year} Music DNA</motion.p>
      <div className="relative mx-auto mt-1 aspect-square w-full max-w-[min(400px,calc(100dvh-470px))] min-w-[220px]" role="img"
        aria-label={`A fingerprint drawn from your five scores: ${dims.map((d) => `${d.label} ${Math.round(d.value * 100)}`).join(", ")}`}>
        <Fingerprint dims={dims} reduced={reduced} />
      </div>
      <h2 className={`${heavy} text-[clamp(26px,7.2vw,50px)] leading-[1.1]`} aria-label={name}>
        {name.split(" ").map((word, wi, all) => {
          const before = all.slice(0, wi).join(" ").length + (wi ? 1 : 0);
          return (
            // Words wrap as a unit; the margin keeps the space that inline-block letters would lose
            <span key={wi} aria-hidden="true" className="inline-block whitespace-nowrap" style={{ marginRight: wi < all.length - 1 ? "0.26em" : undefined }}>
              {word.split("").map((ch, i) => (
                <motion.span key={i} className="inline-block" initial={hidden(reduced, { opacity: 0, x: "-0.6em", scaleX: 1.8 })} animate={{ opacity: 1, x: 0, scaleX: 1 }} transition={at(reduced, nameAt + (before + i) * 0.045, { duration: 0.55 })}>
                  {ch}
                </motion.span>
              ))}
            </span>
          );
        })}
      </h2>
      <motion.div className="mt-3 grid grid-cols-[minmax(0,140px)_1fr] items-center gap-5" initial={hidden(reduced, { opacity: 0, y: 12 })} animate={{ opacity: 1, y: 0 }} transition={at(reduced, chartAt)}>
        <svg viewBox="-4 -4 108 108" className="w-full overflow-visible" aria-hidden="true">
          {dims.map((_, i) => {
            const [x, y] = pt(i, 1);
            return <line key={`a${i}`} x1="50" y1="50" x2={x} y2={y} stroke="#f0f5f4" strokeOpacity=".22" strokeWidth=".6" />;
          })}
          {[0.5, 1].map((r) => <polygon key={r} points={poly(() => r)} fill="none" stroke="#f0f5f4" strokeOpacity=".16" strokeWidth=".6" />)}
          <motion.polygon points={poly((i) => Math.max(0.05, dims[i].value))} fill={ICE} fillOpacity=".22" stroke={ICE} strokeWidth="1.4" strokeLinejoin="round" style={{ transformOrigin: "50px 50px" }}
            initial={hidden(reduced, { scale: 0 })} animate={{ scale: 1 }} transition={at(reduced, chartAt + 0.2, { duration: 0.9 })} />
        </svg>
        <dl className="grid gap-1">
          {dims.map((d) => (
            <div key={d.key} className="flex items-baseline justify-between gap-3 border-b border-[#f0f5f41f] pb-1">
              <dt className="font-strong text-[12px] font-bold tracking-[.1em] uppercase" style={{ color: SOFT }}>{d.label}</dt>
              <dd className="font-strong text-[15px] font-extrabold tabular-nums text-[#b8eeef]">{Math.round(d.value * 100)}</dd>
            </div>
          ))}
        </dl>
      </motion.div>
      <motion.p className="mt-3 line-clamp-2 text-[13px] leading-relaxed" style={{ color: SOFT }} initial={hidden(reduced, { opacity: 0 })} animate={{ opacity: 1 }} transition={at(reduced, chartAt + 0.6)}>
        {dna.ready && dna.archetype ? `${dna.archetype.tagline} ${dna.explanation}` : `Based on ${plural(w.shows, "show")}, it’s too early to call. Music DNA needs at least three shows in a year; here’s how the five sides look so far.`}
      </motion.p>
    </div>
  );
}

function Summary({ w, reduced, actions }: { w: YearlyWrappedData; actions: ReactNode } & SlideProps) {
  const rows = summaryRows(w);
  return (
    <div className="relative flex flex-col">
      <motion.p className={`${kicker} text-[10px] tracking-[.2em] text-[#b8eeef]`} initial={hidden(reduced, { opacity: 0 })} animate={{ opacity: 1 }} transition={at(reduced, 0.1)}>Afterset Wrapped</motion.p>
      <h2 className={`${heavy} relative mt-1 whitespace-nowrap text-[clamp(56px,15vw,108px)] leading-[1.05]`}><Converge text={String(w.year)} reduced={reduced} delay={0.2} duration={1.1} spread={0.3} /><Scan reduced={reduced} delay={1.3} /></h2>
      <p className={`${display} mt-2 text-[clamp(13px,3.5vw,18px)] leading-snug`}><Words text="A year worth remembering." reduced={reduced} delay={0.5} step={0.07} /></p>
      <motion.p className={`${display} mt-3 text-[clamp(18px,5vw,28px)] leading-tight text-[#b8eeef]`} initial={hidden(reduced, { opacity: 0, x: -20 })} animate={{ opacity: 1, x: 0 }} transition={at(reduced, 0.7)}>
        {w.dna.ready && w.dna.archetype ? w.dna.archetype.name : `${plural(w.shows, "night")} out`}
      </motion.p>
      <dl className="mt-6 grid grid-cols-2 gap-x-6 gap-y-4">
        {rows.map(([k, v], i) => (
          <motion.div key={k} className="flex min-w-0 flex-col-reverse" initial={hidden(reduced, { opacity: 0, y: 22 })} animate={{ opacity: 1, y: 0 }} transition={at(reduced, 1 + i * 0.12)}>
            <dt className="font-strong text-[10px] font-bold tracking-[.14em] uppercase" style={{ color: SOFT }}>{k}</dt>
            <dd className="truncate font-heavy text-[clamp(20px,6vw,32px)] leading-tight font-extrabold tracking-[-.03em]">{v}</dd>
          </motion.div>
        ))}
      </dl>
      <motion.div initial={hidden(reduced, { opacity: 0 })} animate={{ opacity: 1 }} transition={at(reduced, 1.4 + rows.length * 0.12)}>{actions}</motion.div>
    </div>
  );
}

/* ============================================================ slide list */

const DARK: Pick<SlideDef, "bg" | "ink"> = { bg: NIGHT, ink: "#f0f5f4" };

export function buildSlides(w: YearlyWrappedData, username: string, summaryActions: ReactNode): SlideDef[] {
  const s: SlideDef[] = [];
  s.push({ key: "open", label: `Your ${w.year} in live music`, ...DARK, bg: "#070b10", glow: ["#26878a", "#356bb8"], ms: 6000, render: (p) => <Opening w={w} {...p} /> });
  s.push({ key: "total", label: `${w.shows} shows`, ...DARK, glow: ["#356bb8", "#26878a"], ms: 7000, render: (p) => <Total w={w} {...p} /> });
  if (w.crowd) s.push({ key: "crowd", label: `${w.year}, in the crowd`, ...DARK, bg: "#0b1118", glow: ["#c4568c", "#356bb8"], ms: sheetTiming(w.crowd.photos.length, "crowd").total * 1000, exportAs: "crowd", wide: true, render: (p) => <Crowd w={w} {...p} /> });
  if (w.fits) s.push({ key: "fits", label: `Your ${w.year} in fits`, bg: "#ffffff", ink: "#111111", glow: ["#ffffff", "#ffffff"], ms: sheetTiming(w.fits.photos.length, "fits").total * 1000, exportAs: "fits", wide: true, render: (p) => <Fits w={w} {...p} /> });
  if (w.lineup.length) s.push({ key: "lineup", label: w.repeats ? "The artists you kept coming back to" : `Your ${w.year} lineup`, ...DARK, glow: ["#c4568c", "#26878a"], ms: 8500, exportAs: "lineup", render: (p) => <Lineup w={w} username={username} {...p} /> });
  if (w.newArtists.length) s.push({ key: "new", label: `${w.newArtists.length} new artists`, ...DARK, glow: ["#7f9f32", "#26878a"], ms: Math.max(6500, 3500 + Math.min(28, w.newArtists.length) * 60), render: (p) => <Discoveries w={w} {...p} /> });
  if (w.genres) s.push({ key: "genres", label: "Your genre universe", ...DARK, glow: ["#4a72d0", "#36abab"], ms: 8000, exportAs: "genres", render: (p) => <Genres w={w} {...p} /> });
  if (w.places) s.push({ key: "places", label: `${w.places.cities.length} cities`, ...DARK, glow: ["#26878a", "#4a72d0"], ms: 4000 + Math.min(12, w.places.cities.length) * 450 + 2500, render: (p) => <Places w={w} {...p} /> });
  if (w.festivals.length) s.push({ key: "festivals", label: `${w.festivals.length} festivals`, ...DARK, glow: ["#d07f35", "#c4568c"], ms: 3500 + Math.min(8, w.festivals.length) * 500 + 2500, render: (p) => <Festivals w={w} {...p} /> });
  if (w.months && w.shows >= 2) s.push({ key: "months", label: `Busiest month: ${w.months.label}`, ...DARK, glow: ["#356bb8", "#b8eeef"], ms: 7000, render: (p) => <Months w={w} {...p} /> });
  if (w.night) s.push({ key: "night", label: "Night of the year", ...DARK, bg: "#05080c", glow: ["#b8eeef", "#c4568c"], ms: 8000, render: (p) => <Night w={w} {...p} /> });
  s.push({ key: "dna", label: w.dna.archetype && w.dna.ready ? `You were ${w.dna.archetype.name}` : "Your Music DNA", ...DARK, glow: ["#26878a", "#c4568c"], ms: 13000, exportAs: "dna", render: (p) => <DnaSlide w={w} {...p} /> });
  s.push({ key: "summary", label: `${w.year} in summary`, ...DARK, glow: ["#26878a", "#356bb8"], ms: 0, render: (p) => <Summary w={w} actions={summaryActions} {...p} /> });
  return s;
}
