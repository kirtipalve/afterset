"use client";

import { AnimatePresence, MotionConfig, motion } from "framer-motion";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { Scope } from "@/lib/insights";
import { shareOrDownload } from "@/lib/shareCard";
import { useStore } from "@/lib/store";
import type { Library } from "@/lib/types";
import { yearlyWrapped, type YearlyWrappedData } from "@/lib/wrapped";
import { crowdPoster, dnaPoster, fitsPoster, genrePoster, lineupPoster, summaryPoster, type PosterFormat } from "@/lib/wrappedPosters";
import { light } from "./kit";
import { Kicker, LOOKS, Motif, lookStyle, rise, type Look } from "./StatsKit";
import { buildSlides, type Exportable } from "./WrappedSlides";

const n = (x: number) => x.toLocaleString("en-GB");
const plural = (x: number, one: string, many = `${one}s`) => `${n(x)} ${x === 1 ? one : many}`;
const display = "font-heavy font-extrabold tracking-[-.05em]";
const COVER_LOOKS: Look[] = [LOOKS.blue, LOOKS.blush, LOOKS.lime, LOOKS.peach, LOOKS.sky, LOOKS.butter, LOOKS.ice];

/** Wrapped: one cover per year with attended shows. Opening one plays the full-screen recap (?play=YEAR). */
export default function Wrapped({ lib, u, years, scope }: { lib: Library; u: string; years: number[]; scope: Scope }) {
  const sp = useSearchParams();
  const router = useRouter();
  const path = usePathname();
  const playing = Number(sp.get("play")) || null;
  const order = scope !== "all" && years.includes(scope) ? [scope, ...years.filter((y) => y !== scope)] : years;
  const covers = useMemo(() => order.map((y) => yearlyWrapped(lib, y)), [lib, order.join()]); // eslint-disable-line react-hooks/exhaustive-deps
  const open = (y: number | null) => {
    const next = new URLSearchParams(sp.toString());
    if (y) next.set("play", String(y));
    else next.delete("play");
    router.replace(`${path}?${next}`, { scroll: false });
  };
  if (!years.length)
    return <p className="rounded-[14px] bg-panel p-8 text-center text-[14px] text-muted">Wrapped appears once you’ve logged a show.</p>;
  return (
    <>
      <p className="-mt-2 mb-5 text-[13px] text-muted">Your year in live music, as a story. Pick a year to watch it, or rewatch an earlier one.</p>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 lg:gap-5">
        {covers.map((w, i) => {
          const look = COVER_LOOKS[(years.length - 1 - years.indexOf(w.year)) % COVER_LOOKS.length];
          const dna = w.dna.ready ? w.dna.archetype : null;
          return (
            <button key={w.year} type="button" onClick={() => open(w.year)} aria-label={`Start your ${w.year} Wrapped`}
              className={`group relative isolate flex cursor-pointer flex-col overflow-hidden rounded-[14px] p-6 text-left transition-transform duration-200 hover:-translate-y-1 ${i === 0 ? "min-h-[320px] sm:col-span-2 lg:row-span-2 lg:min-h-[420px]" : "min-h-[200px]"}`}
              style={{ ...lookStyle(look), ...rise(i) }}>
              {dna && <Motif kind={dna.key} className={`pointer-events-none absolute -right-10 -bottom-10 opacity-40 transition-transform duration-500 group-hover:scale-105 ${i === 0 ? "size-[300px]" : "size-[170px]"}`} />}
              <Kicker>Afterset Wrapped</Kicker>
              <strong className={`${display} mt-2 leading-[.85] ${i === 0 ? "text-[clamp(88px,18vw,168px)]" : "text-[72px]"}`}>{w.year}</strong>
              <span className="relative mt-auto pt-6 font-strong text-[14px] font-bold">{plural(w.shows, "show")} · {plural(w.facts.artists.length, "artist")}{dna ? ` · ${dna.name}` : ""}</span>
              <span className="relative mt-3 inline-flex items-center gap-2 font-strong text-[13px] font-bold">
                <span aria-hidden="true" className="grid size-9 place-items-center rounded-full" style={{ background: look.ink, color: typeof look.bg === "string" && look.bg.startsWith("#") ? look.bg : "#101924" }}>▶</span>
                {i === 0 ? "Start Wrapped" : "Rewatch"}
              </span>
            </button>
          );
        })}
      </div>
      {playing && years.includes(playing) && <Player key={playing} lib={lib} u={u} year={playing} close={() => open(null)} />}
    </>
  );
}

/* ------------------------------------------------------------------ player */

function usePrefersReducedMotion() {
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    const q = matchMedia("(prefers-reduced-motion: reduce)");
    setReduced(q.matches);
    const on = () => setReduced(q.matches);
    q.addEventListener("change", on);
    return () => q.removeEventListener("change", on);
  }, []);
  return reduced;
}

const EXPORT_NAMES: Record<Exportable, string> = { crowd: "in-the-crowd", fits: "in-fits", lineup: "lineup", genres: "genres", dna: "music-dna" };

function Player({ lib, u, year, close }: { lib: Library; u: string; year: number; close: () => void }) {
  const { toast } = useStore();
  const ref = useRef<HTMLDialogElement>(null);
  const bar = useRef<HTMLSpanElement>(null);
  const elapsed = useRef(0);
  const reduced = usePrefersReducedMotion();
  const w = useMemo(() => yearlyWrapped(lib, year), [lib, year]);
  const [index, setIndex] = useState(0);
  const [run, setRun] = useState(0);
  const [paused, setPaused] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);

  const save = async (kind: Exportable | `summary-${PosterFormat}`) => {
    setPaused(true);
    setBusy(kind);
    try {
      const blob = await makePoster(kind, w, u);
      const how = await shareOrDownload(blob, `afterset-${w.year}-${kind.startsWith("summary") ? `wrapped-${kind.slice(8)}` : EXPORT_NAMES[kind as Exportable]}.png`);
      toast(how === "shared" ? "Shared" : "Image saved");
    } catch (e) {
      toast("Couldn’t make the image", "error", (e as Error).message);
    } finally {
      setBusy(null);
      // Disabling the button drops focus to the page; bring it back into the player
      requestAnimationFrame(() => { if (!ref.current?.contains(document.activeElement)) ref.current?.focus(); });
    }
  };
  const replay = useCallback(() => {
    elapsed.current = 0;
    setIndex(0);
    setPaused(false);
    setRun((r) => r + 1);
  }, []);

  const summaryActions = (
    <div className="mt-7 grid gap-2.5">
      <div className="flex flex-wrap gap-2.5">
        <button type="button" className={`${light} min-w-[150px]`} onClick={() => save("summary-story")} disabled={!!busy}>{busy === "summary-story" ? "Making your poster…" : "Share your Wrapped"}</button>
        <button type="button" className="inline-flex min-h-11 cursor-pointer items-center rounded-[9px] px-4 font-strong text-[13px] font-bold ring-1 ring-[#f0f5f455] hover:bg-[#ffffff1a] disabled:opacity-60" onClick={() => save("summary-square")} disabled={!!busy}>{busy === "summary-square" ? "Making…" : "Save square (1:1)"}</button>
      </div>
      <div className="flex flex-wrap gap-2.5">
        <button type="button" className="inline-flex min-h-11 cursor-pointer items-center rounded-[9px] px-4 font-strong text-[13px] font-bold ring-1 ring-[#f0f5f455] hover:bg-[#ffffff1a]" onClick={replay}>Replay</button>
        <button type="button" className="inline-flex min-h-11 cursor-pointer items-center rounded-[9px] px-4 font-strong text-[13px] font-bold hover:bg-[#ffffff1a]" onClick={close}>Back to Stats</button>
      </div>
    </div>
  );
  const slides = buildSlides(w, u, summaryActions);
  const last = slides.length - 1;
  const slide = slides[Math.min(index, last)];

  useEffect(() => {
    const el = ref.current;
    const previous = document.activeElement;
    el?.showModal();
    el?.focus();
    document.documentElement.style.overflow = "hidden";
    return () => {
      el?.close();
      document.documentElement.style.overflow = "";
      if (previous instanceof HTMLElement && previous.isConnected) previous.focus();
    };
  }, []);

  // Preload every photo the recap will show, so frames don't pop in late.
  useEffect(() => {
    const urls = [...(w.crowd?.photos ?? []), ...(w.fits?.photos ?? [])].map((p) => p.url).concat(w.night?.photo ? [w.night.photo] : []);
    const imgs = urls.map((u) => {
      const i = new Image();
      i.decoding = "async";
      i.src = u;
      return i;
    });
    return () => imgs.forEach((i) => (i.src = ""));
  }, [w]);

  // Playback: the bar is moved directly (no re-render per frame); the slide changes when its time is up.
  const auto = !paused && !reduced && index < last && !busy;
  useEffect(() => {
    const el = bar.current;
    if (el) el.style.transform = `scaleX(${index === last || reduced ? 1 : Math.min(1, elapsed.current / slide.ms)})`;
    if (!auto) return;
    let raf = 0;
    const start = performance.now() - elapsed.current;
    const tick = (now: number) => {
      elapsed.current = now - start;
      if (el) el.style.transform = `scaleX(${Math.min(1, elapsed.current / slide.ms)})`;
      if (elapsed.current >= slide.ms) {
        elapsed.current = 0;
        setIndex((i) => Math.min(last, i + 1));
        return;
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [auto, index, last, slide.ms, reduced, run]);

  // Moving by hand resumes playback, like stories elsewhere
  const go = useCallback((d: number) => {
    elapsed.current = 0;
    setPaused(false);
    setIndex((i) => Math.max(0, Math.min(last, i + d)));
  }, [last]);
  // Keys are read on the window: focus can drop to the page when a focused button
  // goes away (a slide changes, or Save is disabled while the image is made).
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey) return;
      const tag = (e.target as HTMLElement | null)?.tagName ?? "";
      if (e.key === "ArrowRight") { e.preventDefault(); go(1); }
      else if (e.key === "ArrowLeft") { e.preventDefault(); go(-1); }
      else if (e.key === " " && !["BUTTON", "A", "INPUT", "TEXTAREA", "SELECT"].includes(tag)) { e.preventDefault(); setPaused((p) => !p); }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [go]);
  const light_ = slide.ink !== "#f0f5f4";
  const ctrl = `grid size-11 cursor-pointer place-items-center rounded-full text-[18px] transition-colors ${light_ ? "hover:bg-[#1019241a]" : "hover:bg-[#ffffff26]"}`;

  return (
    <MotionConfig reducedMotion="user">
      <dialog ref={ref} tabIndex={-1} aria-label={`Your ${w.year} Wrapped`} onCancel={(e) => { e.preventDefault(); close(); }}
        className="fixed inset-0 m-0 h-dvh max-h-none w-screen max-w-none overflow-hidden p-0 outline-none backdrop:bg-night" style={{ background: slide.bg, color: slide.ink, transition: "background .6s ease, color .6s ease" }}>
        {/* Ambient stage light, tinted per slide */}
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
          <motion.div className="absolute -top-[20%] -left-[20%] size-[70vmax] rounded-full blur-[90px]" animate={{ backgroundColor: slide.glow[0], opacity: light_ ? 0.18 : slide.key === "open" ? 0.28 : 0.34 }} transition={{ duration: 1.2 }}
            style={{ animation: reduced ? undefined : "stats-breathe 9s ease-in-out infinite" }} />
          <motion.div className="absolute -right-[25%] -bottom-[25%] size-[65vmax] rounded-full blur-[100px]" animate={{ backgroundColor: slide.glow[1], opacity: light_ ? 0.14 : 0.26 }} transition={{ duration: 1.2 }}
            style={{ animation: reduced ? undefined : "stats-breathe 11s ease-in-out infinite reverse" }} />
        </div>
        {/* Tap zones: the left third goes back, the rest goes forward. Controls sit above them. */}
        <button type="button" aria-label="Previous slide" tabIndex={-1} disabled={index === 0} onClick={() => go(-1)} className="absolute top-24 bottom-24 left-0 z-0 w-1/3 cursor-pointer disabled:cursor-default" />
        <button type="button" aria-label="Next slide" tabIndex={-1} disabled={index === last} onClick={() => go(1)} className="absolute top-24 right-0 bottom-24 z-0 w-2/3 cursor-pointer disabled:cursor-default" />
        <div className={`pointer-events-none relative mx-auto flex h-full flex-col px-5 pt-[max(14px,env(safe-area-inset-top))] pb-[max(16px,env(safe-area-inset-bottom))] sm:px-8 ${slide.wide ? "max-w-[860px]" : "max-w-[620px]"}`}>
          <div className="pointer-events-auto flex gap-1" aria-hidden="true">
            {slides.map((s, i) => (
              <span key={s.key} className="h-[3px] flex-1 overflow-hidden rounded-full" style={{ background: light_ ? "#10192426" : "#f0f5f42b" }}>
                <span ref={i === index ? bar : undefined} className="block h-full origin-left rounded-full" style={{ background: slide.ink, transform: `scaleX(${i < index ? 1 : i > index ? 0 : 0})` }} />
              </span>
            ))}
          </div>
          <div className="pointer-events-auto mt-1.5 flex items-center justify-between">
            <span className="font-strong text-[11px] font-bold tracking-[.7px] uppercase opacity-80">afterset · {w.year}</span>
            <div className="flex items-center">
              {!reduced && index < last && <button type="button" className={ctrl} onClick={() => setPaused((p) => !p)} aria-label={paused ? "Play" : "Pause"}>{paused ? "▶" : "❚❚"}</button>}
              <button type="button" className={ctrl} onClick={close} aria-label="Close Wrapped">×</button>
            </div>
          </div>
          <AnimatePresence mode="wait" initial={false}>
            <motion.section key={`${run}-${slide.key}`} aria-roledescription="slide" aria-label={`${index + 1} of ${slides.length}: ${slide.label}`} aria-live="polite"
              className="relative z-10 flex min-h-0 flex-1 flex-col justify-center py-5 [&_a]:pointer-events-auto [&_button]:pointer-events-auto [&_label]:pointer-events-auto"
              initial={reduced ? { opacity: 0 } : { opacity: 0, scale: 0.97 }} animate={{ opacity: 1, scale: 1 }}
              exit={reduced ? { opacity: 0 } : slide.key === "total" ? { opacity: 0, scale: 1.12, filter: "blur(8px)" } : { opacity: 0, y: -16 }} transition={{ duration: 0.32, ease: [0.2, 0.7, 0.2, 1] }}>
              {slide.render({ reduced, ink: slide.ink })}
            </motion.section>
          </AnimatePresence>
          <div className="pointer-events-auto relative z-10 flex min-h-11 items-center justify-between gap-3">
            <button type="button" className={`${ctrl} hidden sm:grid`} onClick={() => go(-1)} disabled={index === 0} aria-label="Previous slide" style={{ opacity: index === 0 ? 0.3 : 1 }}>‹</button>
            {slide.exportAs ? (
              <button type="button" onClick={() => save(slide.exportAs!)} disabled={!!busy}
                className={`mx-auto inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-full px-4 font-strong text-[12px] font-bold ring-1 disabled:cursor-wait disabled:opacity-60 ${light_ ? "ring-[#10192455] hover:bg-[#1019241a]" : "ring-[#f0f5f455] hover:bg-[#ffffff1a]"}`}>
                <span aria-hidden="true">↓</span>{busy === slide.exportAs ? "Making image…" : "Save image"}
              </button>
            ) : (
              <span className="mx-auto font-strong text-[11px] font-bold tabular-nums opacity-70">{index + 1} / {slides.length}</span>
            )}
            <button type="button" className={`${ctrl} hidden sm:grid`} onClick={() => go(1)} disabled={index === last} aria-label="Next slide" style={{ opacity: index === last ? 0.3 : 1 }}>›</button>
          </div>
        </div>
      </dialog>
    </MotionConfig>
  );
}

function makePoster(kind: Exportable | `summary-${PosterFormat}`, w: YearlyWrappedData, u: string): Promise<Blob> {
  switch (kind) {
    case "crowd": return crowdPoster(w);
    case "fits": return fitsPoster(w);
    case "lineup": return lineupPoster(w, u);
    case "genres": return genrePoster(w);
    case "dna": return dnaPoster(w);
    case "summary-story": return summaryPoster(w, u, "story");
    case "summary-square": return summaryPoster(w, u, "square");
  }
}

