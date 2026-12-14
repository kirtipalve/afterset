"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { wrappedYear, type Scope, type WrappedYear } from "@/lib/insights";
import { shareOrDownload } from "@/lib/shareCard";
import { useStore } from "@/lib/store";
import type { Library } from "@/lib/types";
import { MONTHS_LONG } from "@/lib/util";
import { toShow } from "./adapt";
import { Poster, Stars, format, light, toDate } from "./kit";
import { ARCHETYPE_LOOK, Kicker, LOOKS, Motif, lookStyle, rise, type Look } from "./StatsKit";

const SLIDE_MS = 6500;
const n = (x: number) => x.toLocaleString("en-GB");
const plural = (x: number, one: string, many = `${one}s`) => `${n(x)} ${x === 1 ? one : many}`;
const display = "font-heavy font-extrabold tracking-[-.05em]";
const COVER_LOOKS: Look[] = [LOOKS.blue, LOOKS.blush, LOOKS.lime, LOOKS.peach, LOOKS.sky, LOOKS.butter, LOOKS.ice];
const INTRO: Look = { bg: "radial-gradient(120% 80% at 15% 0%, #26878a 0%, transparent 55%), radial-gradient(90% 70% at 100% 30%, #356bb8 0%, transparent 60%), #101924", ink: "#f0f5f4", soft: "#c9d6de", line: "#f0f5f42b" };

/** Wrapped: one cover per year with shows. Opening one plays the full-screen recap (?play=YEAR). */
export default function Wrapped({ lib, u, years, scope }: { lib: Library; u: string; years: number[]; scope: Scope }) {
  const sp = useSearchParams();
  const router = useRouter();
  const path = usePathname();
  const playing = Number(sp.get("play")) || null;
  const order = scope !== "all" && years.includes(scope) ? [scope, ...years.filter((y) => y !== scope)] : years;
  const covers = useMemo(() => order.map((y) => wrappedYear(lib, y)), [lib, order.join()]); // eslint-disable-line react-hooks/exhaustive-deps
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
      <p className="-mt-2 mb-5 text-[13px] text-muted">Your year in live music, as a story. Open any year to replay it or share it.</p>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 lg:gap-5">
        {covers.map((w, i) => {
          const look = COVER_LOOKS[(years.length - 1 - years.indexOf(w.year)) % COVER_LOOKS.length];
          return (
            <button key={w.year} type="button" onClick={() => open(w.year)} aria-label={`Play your ${w.year} Wrapped`}
              className={`group relative isolate flex cursor-pointer flex-col overflow-hidden rounded-[14px] p-6 text-left transition-transform duration-200 hover:-translate-y-1 ${i === 0 ? "min-h-[320px] sm:col-span-2 lg:row-span-2 lg:min-h-[420px]" : "min-h-[200px]"}`}
              style={{ ...lookStyle(look), ...rise(i) }}>
              {w.dna.archetype && <Motif kind={w.dna.archetype.key} className={`pointer-events-none absolute -right-10 -bottom-10 opacity-40 transition-transform duration-500 group-hover:scale-105 ${i === 0 ? "size-[300px]" : "size-[170px]"}`} />}
              <Kicker>Afterset Wrapped</Kicker>
              <strong className={`${display} mt-2 leading-[.85] ${i === 0 ? "text-[clamp(88px,18vw,168px)]" : "text-[72px]"}`}>{w.year}</strong>
              <span className="relative mt-auto pt-6 font-strong text-[14px] font-bold">{plural(w.facts.shows, "show")} · {plural(w.facts.artists.length, "artist")}{w.dna.archetype ? ` · ${w.dna.archetype.name}` : ""}</span>
              <span className="relative mt-3 inline-flex items-center gap-2 font-strong text-[13px] font-bold">
                <span aria-hidden="true" className="grid size-9 place-items-center rounded-full" style={{ background: look.ink, color: typeof look.bg === "string" && look.bg.startsWith("#") ? look.bg : "#101924" }}>▶</span>
                Play
              </span>
            </button>
          );
        })}
      </div>
      {playing && years.includes(playing) && <Player key={playing} lib={lib} u={u} w={wrappedYear(lib, playing)} close={() => open(null)} />}
    </>
  );
}

/* ------------------------------------------------------------------ player */

type Slide = { key: string; label: string; look: Look; body: ReactNode };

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

function CountUp({ value, reduced }: { value: number; reduced: boolean }) {
  const [v, setV] = useState(reduced ? value : 0);
  useEffect(() => {
    if (reduced) return setV(value);
    let raf = 0;
    const start = performance.now();
    const tick = (now: number) => {
      const t = Math.min(1, Math.max(0, (now - start) / 1200));
      setV(Math.round(value * (1 - Math.pow(1 - t, 3))));
      if (t < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [value, reduced]);
  return <>{n(v)}</>;
}

function Player({ lib, u, w, close }: { lib: Library; u: string; w: WrappedYear; close: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  const reduced = usePrefersReducedMotion();
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const slides = useSlides(lib, u, w, reduced, () => { setIndex(0); setElapsed(0); setPaused(false); }, close);
  const last = slides.length - 1;

  useEffect(() => {
    const el = ref.current;
    const previous = document.activeElement;
    el?.showModal();
    el?.focus(); // the dialog itself, so no control starts out focused
    document.documentElement.style.overflow = "hidden";
    return () => {
      el?.close();
      document.documentElement.style.overflow = "";
      if (previous instanceof HTMLElement && previous.isConnected) previous.focus();
    };
  }, []);
  // Auto-advance unless paused, on the last slide, or the visitor prefers reduced motion
  const auto = !paused && !reduced && index < last;
  useEffect(() => {
    if (!auto) return;
    let raf = 0;
    const start = performance.now() - elapsed;
    const tick = (now: number) => {
      const t = now - start;
      if (t >= SLIDE_MS) {
        setElapsed(0);
        setIndex((i) => Math.min(last, i + 1));
        return;
      }
      setElapsed(t);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [auto, index, last]); // eslint-disable-line react-hooks/exhaustive-deps

  const go = useCallback((d: number) => { setElapsed(0); setIndex((i) => Math.max(0, Math.min(last, i + d))); }, [last]);
  const onKey = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowRight") { e.preventDefault(); go(1); }
    else if (e.key === "ArrowLeft") { e.preventDefault(); go(-1); }
    else if (e.key === " " && (e.target as HTMLElement).tagName !== "BUTTON") { e.preventDefault(); setPaused((p) => !p); }
  };
  const slide = slides[index];
  const ctrl = "grid size-11 cursor-pointer place-items-center rounded-full text-[18px] transition-colors hover:bg-[#ffffff26]";

  return (
    <dialog ref={ref} tabIndex={-1} aria-label={`Your ${w.year} Wrapped`} onCancel={(e) => { e.preventDefault(); close(); }} onKeyDown={onKey}
      className="fixed inset-0 m-0 h-dvh max-h-none w-screen max-w-none overflow-hidden p-0 text-ink outline-none backdrop:bg-night" style={{ background: slide.look.bg, color: slide.look.ink, transition: "background .5s ease, color .5s ease" }}>
      {/* Tap zones across the whole screen: the left third goes back, the rest goes forward */}
      <button type="button" aria-label="Previous slide" tabIndex={-1} disabled={index === 0} onClick={() => go(-1)} className="absolute top-24 bottom-20 left-0 w-1/3 cursor-pointer disabled:cursor-default" />
      <button type="button" aria-label="Next slide" tabIndex={-1} disabled={index === last} onClick={() => go(1)} className="absolute top-24 bottom-20 right-0 w-2/3 cursor-pointer disabled:cursor-default" />
      <div className="pointer-events-none relative mx-auto flex h-full max-w-[620px] flex-col [&>*]:pointer-events-auto [&>section]:pointer-events-none px-5 pt-[max(16px,env(safe-area-inset-top))] pb-[max(20px,env(safe-area-inset-bottom))] sm:px-8">
        <div className="flex gap-1" aria-hidden="true">
          {slides.map((s, i) => (
            <span key={s.key} className="h-[3px] flex-1 overflow-hidden rounded-full" style={{ background: slide.look.line }}>
              <span className="block h-full origin-left rounded-full" style={{ background: slide.look.ink, transform: `scaleX(${i < index ? 1 : i > index ? 0 : reduced || index === last ? 1 : elapsed / SLIDE_MS})` }} />
            </span>
          ))}
        </div>
        <div className="mt-2 flex items-center justify-between">
          <span className="font-strong text-[11px] font-bold tracking-[.7px] uppercase opacity-80">afterset · {w.year}</span>
          <div className="flex items-center">
            {!reduced && index < last && <button type="button" className={ctrl} onClick={() => setPaused((p) => !p)} aria-label={paused ? "Play" : "Pause"}>{paused ? "▶" : "❚❚"}</button>}
            <button type="button" className={ctrl} onClick={close} aria-label="Close Wrapped">×</button>
          </div>
        </div>
        <section key={slide.key} aria-roledescription="slide" aria-label={`${index + 1} of ${slides.length}: ${slide.label}`} aria-live="polite"
          className="pointer-events-none relative z-10 flex min-h-0 flex-1 flex-col justify-center py-6 [&_a]:pointer-events-auto [&_button]:pointer-events-auto">
          {slide.body}
        </section>
        <div className="relative z-10 hidden items-center justify-between sm:flex">
          <button type="button" className={ctrl} onClick={() => go(-1)} disabled={index === 0} aria-label="Previous slide" style={{ opacity: index === 0 ? 0.3 : 1 }}>‹</button>
          <span className="font-strong text-[11px] font-bold tabular-nums opacity-80">{index + 1} / {slides.length}</span>
          <button type="button" className={ctrl} onClick={() => go(1)} disabled={index === last} aria-label="Next slide" style={{ opacity: index === last ? 0.3 : 1 }}>›</button>
        </div>
      </div>
    </dialog>
  );
}

function useSlides(lib: Library, u: string, w: WrappedYear, reduced: boolean, replay: () => void, close: () => void): Slide[] {
  const { toast } = useStore();
  const [busy, setBusy] = useState(false);
  const f = w.facts;
  const name = lib.user.displayName.trim().split(/\s+/)[0] || lib.user.username;
  const r = (i: number) => (reduced ? undefined : rise(i));
  const slides: Slide[] = [];

  slides.push({
    key: "intro", label: `${w.year}, your year in live music`, look: INTRO,
    body: <>
      <Kicker>Afterset Wrapped</Kicker>
      <h2 className={`${display} mt-3 text-[clamp(110px,34vw,220px)] leading-[.8]`} style={r(0)}>{w.year}</h2>
      <p className="mt-6 font-heavy text-[clamp(26px,7vw,40px)] leading-tight font-extrabold tracking-[-.03em]" style={r(2)}>Your year in live music.</p>
      <p className="mt-3 text-[15px]" style={{ ...r(4), color: INTRO.soft }}>Ready, {name}? Tap to go on.</p>
    </>,
  });

  const diff = w.previous ? f.shows - w.previous.shows : null;
  slides.push({
    key: "total", label: `${f.shows} shows`, look: LOOKS.blue,
    body: <>
      <p className="font-heavy text-[24px] font-extrabold tracking-[-.02em]" style={r(0)}>You went to</p>
      <strong className={`${display} text-[clamp(140px,44vw,260px)] leading-[.85]`} style={r(1)}><CountUp value={f.shows} reduced={reduced} /></strong>
      <p className="font-heavy text-[clamp(30px,8vw,44px)] font-extrabold tracking-[-.03em]" style={r(2)}>{f.shows === 1 ? "show" : "shows"}</p>
      <div className="mt-6 flex max-w-[420px] flex-wrap gap-2" aria-hidden="true">
        {f.entries.map((e, k) => <span key={e.attendance.id} className={`size-4 rounded-full ${e.event.type === "festival" ? "bg-ice" : "bg-[#f0f5f4]/50"}`} style={reduced ? undefined : { animation: "stats-grow .4s ease-out both", animationDelay: `${600 + k * 60}ms` }} />)}
      </div>
      {diff !== null && w.previous && <p className="mt-6 text-[16px]" style={{ ...r(5), color: LOOKS.blue.soft }}>
        {diff > 0 ? `${plural(diff, "show")} more than ${w.previous.scope}.` : diff < 0 ? `${plural(-diff, "show")} fewer than ${w.previous.scope}.` : `The same as ${w.previous.scope}.`}
      </p>}
    </>,
  });

  if (w.keptComingBack.length) {
    const thisYear = w.keptComingBackKind === "this-year";
    slides.push({
      key: "kept", label: thisYear ? "The artists you kept coming back to" : "Old favourites you went back to", look: LOOKS.blush,
      body: <>
        <h2 className={`${display} text-[clamp(34px,9vw,52px)] leading-[1]`} style={r(0)}>{thisYear ? "The artists you kept coming back to" : "Old favourites you went back to"}</h2>
        <ol className="mt-8 space-y-4">
          {w.keptComingBack.map((a, k) => (
            <li key={a.artist.id} className="flex items-baseline gap-4" style={r(2 + k)}>
              <span className="w-6 shrink-0 font-heavy text-[18px] font-extrabold opacity-60">{k + 1}</span>
              <span className={`${display} min-w-0 flex-1 text-[clamp(26px,7vw,38px)] leading-tight`}>{a.artist.name}</span>
              <span className="shrink-0 text-right font-strong text-[14px] font-bold">{a.count >= 2 ? `${a.count}× this year` : `${a.total}× so far`}</span>
            </li>
          ))}
        </ol>
      </>,
    });
  }

  if (f.newArtists.length) {
    const shown = f.newArtists.slice(0, 12);
    slides.push({
      key: "new", label: `${f.newArtists.length} artists for the first time`, look: LOOKS.lime,
      body: <>
        <strong className={`${display} text-[clamp(120px,36vw,200px)] leading-[.85]`} style={r(0)}><CountUp value={f.newArtists.length} reduced={reduced} /></strong>
        <h2 className="mt-2 font-heavy text-[clamp(28px,8vw,40px)] leading-tight font-extrabold tracking-[-.03em]" style={r(1)}>{f.newArtists.length === 1 ? "artist" : "artists"} you saw for the first time</h2>
        <ul className="mt-6 flex flex-wrap gap-2">
          {shown.map((a, k) => <li key={a.id} className="rounded-full px-3 py-1.5 font-strong text-[13px] font-bold" style={{ boxShadow: `inset 0 0 0 1.5px ${LOOKS.lime.ink}`, ...(reduced ? {} : rise(3 + k * 0.6)) }}>{a.name}</li>)}
          {f.newArtists.length > shown.length && <li className="px-2 py-1.5 font-strong text-[13px] font-bold" style={{ color: LOOKS.lime.soft }}>and {f.newArtists.length - shown.length} more</li>}
        </ul>
      </>,
    });
  }

  slides.push({
    key: "places", label: `${f.cities.length} cities`, look: LOOKS.ice,
    body: <>
      <h2 className={`${display} text-[clamp(40px,11vw,64px)] leading-[.95]`} style={r(0)}>{plural(f.cities.length, "city", "cities")}.<br />{plural(f.countries.length, "country", "countries")}.</h2>
      <ul className="mt-8 space-y-2">
        {f.cities.slice(0, 6).map((c, k) => (
          <li key={c.city + c.code} className="flex items-baseline justify-between gap-4 border-b pb-2" style={{ borderColor: LOOKS.ice.line, ...r(2 + k) }}>
            <span className="font-heavy text-[clamp(22px,6vw,30px)] font-extrabold tracking-[-.03em]">{c.city}</span>
            <span className="font-strong text-[14px] font-bold">{plural(c.count, "show")}</span>
          </li>
        ))}
      </ul>
      {f.farthest && f.home && <p className="mt-5 text-[14px]" style={{ ...r(9), color: LOOKS.ice.soft }}>Furthest from home: {f.farthest.entry.place.city}, about {n(f.farthest.km)} km from {f.home.city}.</p>}
    </>,
  });

  if (w.festivalNames.length) {
    slides.push({
      key: "festivals", label: `${w.festivalNames.length} festivals`, look: LOOKS.peach,
      body: <>
        <Motif kind="festival" className="pointer-events-none absolute -top-6 -right-16 size-[240px] opacity-50" />
        <p className="font-heavy text-[24px] font-extrabold tracking-[-.02em]" style={r(0)}>Festival season</p>
        <strong className={`${display} mt-2 text-[clamp(110px,32vw,190px)] leading-[.85]`} style={r(1)}>{w.festivalNames.length}</strong>
        <p className="font-heavy text-[clamp(26px,7vw,36px)] font-extrabold tracking-[-.03em]" style={r(2)}>{w.festivalNames.length === 1 ? "festival" : "festivals"}, {plural(f.festivalDays, "day")} on site, {plural(f.festivalSets, "set")}</p>
        <ul className="mt-6 space-y-1">
          {w.festivalNames.slice(0, 5).map((x, k) => <li key={x} className="font-strong text-[17px] font-bold" style={r(4 + k)}>{x}</li>)}
        </ul>
      </>,
    });
  }

  if (f.busiestMonth) {
    const max = Math.max(1, ...f.monthCounts);
    slides.push({
      key: "month", label: `Busiest month: ${MONTHS_LONG[f.busiestMonth.month]}`, look: LOOKS.sky,
      body: <>
        <p className="font-heavy text-[24px] font-extrabold tracking-[-.02em]" style={r(0)}>Your busiest month</p>
        <h2 className={`${display} mt-1 text-[clamp(64px,18vw,112px)] leading-[.9]`} style={r(1)}>{MONTHS_LONG[f.busiestMonth.month]}</h2>
        <p className="mt-2 font-strong text-[18px] font-bold" style={r(2)}>{plural(f.busiestMonth.count, "show")}</p>
        <div className="mt-8 flex h-[140px] items-end gap-1.5" aria-hidden="true">
          {f.monthCounts.map((v, m) => (
            <div key={m} className="flex h-full flex-1 flex-col items-center justify-end">
              <span className="w-full origin-bottom rounded-t-[4px]" style={{ height: `${(v / max) * 100}%`, minHeight: v ? 4 : 2, background: m === f.busiestMonth!.month ? LOOKS.sky.ink : `${LOOKS.sky.ink}40`, animation: reduced ? undefined : "stats-bar .8s cubic-bezier(.2,.7,.2,1) both", animationDelay: `${400 + m * 50}ms` }} />
              <span className="mt-1.5 text-[11px] font-bold">{MONTHS_LONG[m][0]}</span>
            </div>
          ))}
        </div>
      </>,
    });
  }

  if (w.night) {
    const show = toShow(lib, w.night, u);
    const quote = w.night.review?.favouriteMoment || w.night.review?.body;
    slides.push({
      key: "night", label: `Night of the year: ${show.artist}`, look: LOOKS.plum,
      body: <>
        <p className="font-heavy text-[24px] font-extrabold tracking-[-.02em]" style={r(0)}>Night of the year</p>
        <div className="mt-5 w-full max-w-[420px]" style={r(1)}><Poster show={show} variant="recent" number={1} /></div>
        <h2 className={`${display} mt-5 text-[clamp(32px,9vw,48px)] leading-[1]`} style={r(2)}>{show.artist}</h2>
        <p className="mt-2 flex flex-wrap items-center gap-3 text-[14px]" style={{ ...r(3), color: LOOKS.plum.soft }}>{format(toDate(show.date), { day: "numeric", month: "long" })} · {show.venue}<Stars rating={show.rating} /></p>
        {quote && <p className="mt-5 font-heavy text-[clamp(18px,5vw,22px)] leading-snug font-extrabold tracking-[-.02em]" style={r(4)}>“{quote.length > 140 ? `${quote.slice(0, 137).trimEnd()}…` : quote}”</p>}
      </>,
    });
  }

  if (w.dna.ready && w.dna.archetype) {
    const a = w.dna.archetype;
    const look = ARCHETYPE_LOOK[a.key];
    slides.push({
      key: "dna", label: `You were ${a.name}`, look,
      body: <>
        <Motif kind={a.key} className="pointer-events-none absolute -right-10 bottom-0 size-[260px] opacity-50" />
        <p className="font-heavy text-[24px] font-extrabold tracking-[-.02em]" style={r(0)}>In {w.year} you were</p>
        <h2 className={`${display} mt-2 text-[clamp(52px,15vw,96px)] leading-[.92]`} style={r(1)}>{a.name}</h2>
        <p className="mt-4 font-strong text-[19px] font-bold" style={r(2)}>{a.tagline}</p>
        <p className="relative mt-4 text-[15px] leading-relaxed" style={{ ...r(3), color: look.soft }}>{w.dna.explanation}</p>
      </>,
    });
  }

  const share = async () => {
    setBusy(true);
    try {
      const blob = await drawCard(lib, w);
      const how = await shareOrDownload(blob, `afterset-wrapped-${w.year}.png`);
      toast(how === "shared" ? "Shared" : "Card downloaded");
    } catch {
      toast("Couldn’t make the card", "error");
    } finally {
      setBusy(false);
    }
  };
  const summary: [string, string][] = [
    ["Shows", n(f.shows)],
    ["Artists", n(f.artists.length)],
    ["First times", n(f.newArtists.length)],
    ["Cities", n(f.cities.length)],
    ...(f.festivals.length ? [["Festivals", n(f.festivals.length)] as [string, string]] : []),
    ...(f.topArtist ? [["Most seen", f.topArtist.artist.name] as [string, string]] : []),
  ];
  slides.push({
    key: "summary", label: `${w.year} in summary`, look: INTRO,
    body: <>
      <Kicker>Your {w.year} Wrapped</Kicker>
      <h2 className={`${display} mt-2 text-[clamp(44px,12vw,72px)] leading-[.95]`} style={r(0)}>{w.dna.archetype ? w.dna.archetype.name : `${w.year} live`}</h2>
      <dl className="mt-8 grid grid-cols-2 gap-x-6 gap-y-5">
        {summary.map(([k, v], i) => (
          <div key={k} className="flex flex-col-reverse" style={r(1 + i)}>
            <dt className="font-strong text-[11px] font-bold tracking-[.6px] uppercase" style={{ color: INTRO.soft }}>{k}</dt>
            <dd className={`${display} text-[clamp(26px,7vw,40px)] leading-tight break-words`}>{v}</dd>
          </div>
        ))}
      </dl>
      <div className="mt-10 flex flex-wrap gap-3" style={r(8)}>
        <button type="button" className={`${light} min-w-[150px]`} onClick={share} disabled={busy}>{busy ? "Making your card…" : "Share your Wrapped"}</button>
        <button type="button" className="inline-flex min-h-11 cursor-pointer items-center rounded-[9px] px-4 font-strong text-[13px] font-bold ring-1 ring-[#f0f5f455] hover:bg-[#ffffff1a]" onClick={replay}>Replay</button>
        <button type="button" className="inline-flex min-h-11 cursor-pointer items-center rounded-[9px] px-4 font-strong text-[13px] font-bold hover:bg-[#ffffff1a]" onClick={close}>Done</button>
      </div>
    </>,
  });
  return slides;
}

/* ------------------------------------------------------------- share card */

/** A 1080×1920 story card of the year, drawn on a canvas so it looks the same everywhere. */
async function drawCard(lib: Library, w: WrappedYear): Promise<Blob> {
  const W = 1080, H = 1920;
  const c = document.createElement("canvas");
  c.width = W;
  c.height = H;
  const ctx = c.getContext("2d")!;
  await document.fonts?.ready;
  const family = getComputedStyle(document.body).fontFamily || "sans-serif";
  const f = w.facts;
  const look = w.dna.archetype ? ARCHETYPE_LOOK[w.dna.archetype.key] : LOOKS.blue;

  ctx.fillStyle = "#101924";
  ctx.fillRect(0, 0, W, H);
  const glow = (x: number, y: number, r: number, color: string) => {
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, color);
    g.addColorStop(1, "rgba(16,25,36,0)");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
  };
  glow(160, 120, 900, "rgba(38,135,138,.75)");
  glow(1000, 520, 820, "rgba(53,107,184,.7)");

  ctx.fillStyle = "#b8eeef";
  ctx.font = `700 34px ${family}`;
  ctx.fillText(`AFTERSET WRAPPED`, 90, 150);
  ctx.fillStyle = "#f0f5f4";
  ctx.font = `800 300px ${family}`;
  ctx.fillText(String(w.year), 70, 420);

  // Personality band
  const bandY = 520;
  const bg = ctx.createLinearGradient(0, bandY, W, bandY + 300);
  const stops = (look.bg.match(/#[0-9a-f]{6}/gi) ?? [look.bg, look.bg]).slice(0, 2);
  bg.addColorStop(0, stops[0]);
  bg.addColorStop(1, stops[1] ?? stops[0]);
  ctx.fillStyle = bg;
  ctx.beginPath();
  ctx.roundRect(70, bandY, W - 140, 300, 36);
  ctx.fill();
  ctx.fillStyle = look.ink;
  ctx.font = `700 32px ${family}`;
  ctx.fillText(w.dna.archetype ? `IN ${w.year} I WAS` : "MY YEAR IN LIVE MUSIC", 120, bandY + 80);
  ctx.font = `800 ${w.dna.archetype && w.dna.archetype.name.length > 14 ? 84 : 100}px ${family}`;
  ctx.fillText(w.dna.archetype?.name ?? `${f.shows} shows`, 116, bandY + 200);
  if (w.dna.archetype) {
    ctx.font = `700 34px ${family}`;
    ctx.fillText(w.dna.archetype.tagline, 120, bandY + 258);
  }

  const rows: [string, string][] = [
    ["Shows", n(f.shows)],
    ["Artists", n(f.artists.length)],
    ["First times", n(f.newArtists.length)],
    ["Cities", n(f.cities.length)],
  ];
  rows.forEach(([k, v], i) => {
    const x = 90 + (i % 2) * 470, y = 1000 + Math.floor(i / 2) * 230;
    ctx.fillStyle = "#f0f5f4";
    ctx.font = `800 140px ${family}`;
    ctx.fillText(v, x, y + 120);
    ctx.fillStyle = "#b7c8d2";
    ctx.font = `700 34px ${family}`;
    ctx.fillText(k.toUpperCase(), x + 4, y + 175);
  });
  let y = 1530;
  const line = (label: string, value: string) => {
    ctx.fillStyle = "#b7c8d2";
    ctx.font = `700 30px ${family}`;
    ctx.fillText(label.toUpperCase(), 90, y);
    ctx.fillStyle = "#f0f5f4";
    ctx.font = `800 52px ${family}`;
    let text = value;
    while (ctx.measureText(text).width > W - 180 && text.length > 4) text = `${text.slice(0, -2)}…`;
    ctx.fillText(text, 90, y + 62);
    y += 140;
  };
  if (f.topArtist) line("Most seen", `${f.topArtist.artist.name} · ${f.topArtist.count}×`);
  if (f.busiestMonth) line("Busiest month", MONTHS_LONG[f.busiestMonth.month]);

  ctx.fillStyle = "#b8eeef";
  ctx.font = `700 32px ${family}`;
  ctx.fillText(`afterset · @${lib.user.username}`, 90, H - 90);

  return new Promise((resolve, reject) => c.toBlob((b) => (b ? resolve(b) : reject(new Error("toBlob failed"))), "image/png"));
}
