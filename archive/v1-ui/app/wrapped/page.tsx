"use client";

import { AnimatePresence, motion } from "framer-motion";
import { ChevronLeft, ChevronRight, Download, Pause, Play, X } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Artwork } from "@/components/Artwork";
import { Avatar } from "@/components/ui";
import { flag } from "@/lib/geo";
import { renderCard, shareOrDownload, type CardSpec } from "@/lib/shareCard";
import { computeStats, GENRE_COLORS, type Stats } from "@/lib/stats";
import { useStore } from "@/lib/store";
import { cn, monthShort, MONTHS_LONG, yearOf } from "@/lib/util";

const DURATION = 6500;

interface Slide {
  id: string;
  bg: string; // tailwind classes
  card: CardSpec;
  render: () => ReactNode;
}

export default function WrappedPage() {
  return (
    <Suspense>
      <Wrapped />
    </Suspense>
  );
}

const ease = [0.16, 1, 0.3, 1] as const;
const Up = ({ children, d = 0, className }: { children: ReactNode; d?: number; className?: string }) => (
  <motion.div initial={{ opacity: 0, y: 40 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.8, delay: d, ease }} className={className}>
    {children}
  </motion.div>
);
const Pop = ({ children, d = 0, className }: { children: ReactNode; d?: number; className?: string }) => (
  <motion.div initial={{ opacity: 0, scale: 0.4, rotate: -8 }} animate={{ opacity: 1, scale: 1, rotate: 0 }} transition={{ type: "spring", bounce: 0.45, duration: 0.9, delay: d }} className={className}>
    {children}
  </motion.div>
);

function Wrapped() {
  const { lib, toast } = useStore();
  const router = useRouter();
  const params = useSearchParams();
  const years = useMemo(() => [...new Set(lib.attendances.filter((a) => a.status === "attended").map((a) => lib.events.find((e) => e.id === a.eventId)?.startDate).filter(Boolean).map((d) => yearOf(d!)))].sort((a, b) => b - a), [lib]);
  const param = params.get("year");
  const initial: "all" | number = param === "all" ? "all" : param ? Number(param) : years.includes(new Date().getFullYear()) ? new Date().getFullYear() : (years[0] ?? "all");
  const [scope, setScope] = useState<"all" | number>(initial);
  const s = useMemo(() => computeStats(lib, scope), [lib, scope]);
  const slides = useMemo(() => buildSlides(s, lib.user.displayName.split(" ")[0]), [s, lib.user.displayName]);
  const [i, setI] = useState(0);
  const [paused, setPaused] = useState(false);
  const [busy, setBusy] = useState(false);
  const progress = useRef(0);
  const [, force] = useState(0);
  const hold = useRef<{ t: number | null; held: boolean }>({ t: null, held: false });

  const go = useCallback(
    (d: number) => {
      setI((x) => Math.max(0, Math.min(slides.length - 1, x + d)));
      progress.current = 0;
    },
    [slides.length],
  );

  useEffect(() => {
    setI(0);
    progress.current = 0;
  }, [scope]);

  // Auto-advance (stops on the last slide)
  useEffect(() => {
    let raf = 0;
    let last = performance.now();
    const tick = (t: number) => {
      const dt = t - last;
      last = t;
      if (!paused && i < slides.length - 1) {
        progress.current += dt / DURATION;
        if (progress.current >= 1) {
          go(1);
        }
        force((n) => (n + 1) % 1000);
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [paused, i, slides.length, go]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "ArrowRight") go(1);
      else if (e.key === "ArrowLeft") go(-1);
      else if (e.key === " ") {
        e.preventDefault();
        setPaused((p) => !p);
      } else if (e.key === "Escape") router.push(`/u/${lib.user.username}`);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [go, router, lib.user.username]);

  const download = async () => {
    setBusy(true);
    try {
      const blob = await renderCard(slides[i].card);
      const r = await shareOrDownload(blob, `afterset-wrapped-${scope}-${slides[i].id}.png`);
      toast(r === "shared" ? "Shared ✦" : "Story card saved ✦");
    } catch {
      toast("Couldn't make the card, sorry", "pink");
    } finally {
      setBusy(false);
    }
  };

  const slide = slides[i];

  // Tap zones: left third goes back, the rest goes forward. Press and hold to pause.
  const onPointerDown = () => {
    hold.current.held = false;
    hold.current.t = window.setTimeout(() => {
      hold.current.held = true;
      setPaused(true);
    }, 250);
  };
  const onPointerUp = (e: React.PointerEvent) => {
    if (hold.current.t) clearTimeout(hold.current.t);
    hold.current.t = null;
    if (hold.current.held) setPaused(false);
    else go(e.clientX - (e.currentTarget as HTMLElement).getBoundingClientRect().left < (e.currentTarget as HTMLElement).clientWidth / 3 ? -1 : 1);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black">
      <div className={cn("relative h-full w-full overflow-hidden transition-colors duration-700 sm:h-[min(92dvh,900px)] sm:w-auto sm:aspect-[9/16] sm:rounded-[10px]", slide.bg)}>
        {/* Progress */}
        <div className="absolute inset-x-0 top-0 z-20 flex gap-1 p-3 pt-[max(12px,env(safe-area-inset-top))]">
          {slides.map((sl, k) => (
            <button key={sl.id} onClick={() => setI(k)} className="h-1 flex-1 overflow-hidden rounded-full bg-white/25" aria-label={`Slide ${k + 1}`}>
              <div className="h-full bg-white" style={{ width: k < i ? "100%" : k === i ? `${Math.min(1, progress.current) * 100}%` : "0%" }} />
            </button>
          ))}
        </div>
        <div className="absolute inset-x-0 top-6 z-20 flex items-center justify-between px-3 pt-[env(safe-area-inset-top)]">
          <div className="flex items-center gap-2 font-display text-sm font-extrabold">
            afterset <span className="font-mono text-[10px] font-normal uppercase tracking-widest opacity-70">wrapped {scope === "all" ? "all-time" : scope}</span>
          </div>
          <div className="flex items-center gap-1">
            <button onClick={() => setPaused((p) => !p)} className="rounded-full p-2 hover:bg-white/15" aria-label={paused ? "Play" : "Pause"}>
              {paused ? <Play size={18} /> : <Pause size={18} />}
            </button>
            <button onClick={() => router.push(`/u/${lib.user.username}`)} className="rounded-full p-2 hover:bg-white/15" aria-label="Close">
              <X size={20} />
            </button>
          </div>
        </div>

        {/* Slide */}
        <div className="absolute inset-0 z-10 touch-manipulation select-none" onPointerDown={onPointerDown} onPointerUp={onPointerUp} onPointerLeave={() => hold.current.t && clearTimeout(hold.current.t)}>
          <AnimatePresence mode="wait">
            <motion.div key={`${scope}-${slide.id}`} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, scale: 0.98 }} transition={{ duration: 0.35 }} className="absolute inset-0 flex flex-col justify-center px-6 pb-28 pt-20 sm:px-8">
              {slide.render()}
            </motion.div>
          </AnimatePresence>
        </div>

        {/* Bottom bar */}
        <div className="absolute inset-x-0 bottom-0 z-20 flex items-center justify-between gap-2 p-4 pb-[max(16px,env(safe-area-inset-bottom))]">
          <button onClick={() => go(-1)} disabled={i === 0} className="rounded-full bg-black/25 p-3 backdrop-blur transition hover:bg-black/40 disabled:opacity-30" aria-label="Previous">
            <ChevronLeft />
          </button>
          <button onClick={download} disabled={busy} className="inline-flex items-center gap-2 rounded-full bg-white px-5 py-3 font-display text-xs font-extrabold uppercase tracking-wide text-black transition active:scale-95 disabled:opacity-60">
            <Download size={15} /> {busy ? "Making…" : "Share this slide"}
          </button>
          <button onClick={() => go(1)} disabled={i === slides.length - 1} className="rounded-full bg-black/25 p-3 backdrop-blur transition hover:bg-black/40 disabled:opacity-30" aria-label="Next">
            <ChevronRight />
          </button>
        </div>

        {/* Year picker on the intro and outro */}
        {(i === 0 || i === slides.length - 1) && (
          <div className="absolute inset-x-0 bottom-24 z-20 flex justify-center gap-1.5 px-4">
            {(["all", ...years] as const).map((y) => (
              <button key={y} onClick={() => setScope(y)} className={cn("whitespace-nowrap rounded-full px-3 py-1 font-mono text-xs transition", scope === y ? "bg-white text-black" : "bg-black/25 hover:bg-black/40")}>
                {y === "all" ? "All time" : y}
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ slides */

function buildSlides(s: Stats, firstName: string): Slide[] {
  const label = s.scope === "all" ? "All time" : String(s.scope);
  const footer = `${firstName}'s live music wrapped · ${label}`;
  const period = s.scope === "all" ? "so far" : `in ${s.scope}`;
  const slides: Slide[] = [];

  if (!s.totalEvents) {
    return [
      {
        id: "empty",
        bg: "bg-ink text-cream",
        card: { bg: ["#09090C", "#18181F"], fg: "#F4F1EA", accent: "#D4FF3A", kicker: label, big: "The stage is set.", lines: ["Log a night to unlock your Wrapped."], footer },
        render: () => (
          <Up>
            <div className="font-display text-6xl font-extrabold leading-[0.9]">The stage is set.</div>
            <p className="mt-4 font-serif text-2xl italic">Nothing logged for {label} yet.</p>
          </Up>
        ),
      },
    ];
  }

  slides.push({
    id: "intro",
    bg: "bg-gradient-to-br from-[#2E5BFF] via-[#6b3cff] to-[#FF4FA3] text-cream",
    card: { bg: ["#2E5BFF", "#FF4FA3"], fg: "#F4F1EA", accent: "#D4FF3A", kicker: `Live music wrapped · ${label}`, big: "You showed up. You danced. You lived.", footer },
    render: () => (
      <>
        <div className="absolute inset-0 -z-10 opacity-50 mix-blend-screen">
          <Artwork seed={11} hue={260} variant="laser" />
        </div>
        <Up className="font-mono text-xs uppercase tracking-[0.3em]">Live music wrapped · {label}</Up>
        {["You showed up.", "You danced.", "You lived."].map((t, k) => (
          <Up key={t} d={0.3 + k * 0.45} className="font-display text-[clamp(3rem,13vw,4.6rem)] font-extrabold uppercase leading-[0.88] tracking-tighter">
            {t}
          </Up>
        ))}
        <Up d={1.8} className="mt-6 font-serif text-xl italic opacity-90">
          Tap to relive it, {firstName}.
        </Up>
      </>
    ),
  });

  slides.push({
    id: "nights",
    bg: "bg-lime text-ink",
    card: { bg: ["#D4FF3A", "#B5E61E"], fg: "#09090C", accent: "#FF4FA3", kicker: label, big: `${s.totalEvents} nights of live music.`, lines: [`${s.festivals} festivals. ${s.setsSeen} sets.`], footer },
    render: () => (
      <>
        <Up className="font-mono text-xs uppercase tracking-[0.3em]">{s.scope === "all" ? "All together" : `Across ${s.scope}`}, you went to</Up>
        <Pop d={0.2} className="font-display text-[clamp(9rem,48vw,16rem)] font-extrabold leading-[0.8] tracking-tighter">
          {s.totalEvents}
        </Pop>
        <Up d={0.6} className="font-display text-4xl font-extrabold uppercase leading-none">nights of live music.</Up>
        <Up d={1.1} className="mt-6 flex flex-wrap gap-2 text-sm font-bold">
          {(["concert", "festival", "dj_set", "rave", "gig"] as const)
            .filter((t) => s.typeCounts[t])
            .map((t) => (
              <span key={t} className="rounded-full bg-ink px-3 py-1 text-lime">
                {s.typeCounts[t]} {t === "dj_set" ? "DJ set" : t}
                {s.typeCounts[t] > 1 ? "s" : ""}
              </span>
            ))}
        </Up>
      </>
    ),
  });

  slides.push({
    id: "scale",
    bg: "bg-ink text-cream",
    card: { bg: ["#09090C", "#23232C"], fg: "#F4F1EA", accent: "#B9A6FF", kicker: label, big: `${s.uniqueArtists} artists. ${s.cities.length} cities. ${s.scope === "all" ? "Countless memories." : "One unforgettable year."}`, footer },
    render: () => (
      <>
        <Up className="font-display text-[clamp(3.5rem,16vw,5.5rem)] font-extrabold leading-[0.85] tracking-tighter">
          <span className="text-lavender">{s.uniqueArtists}</span> artists.
        </Up>
        <Up d={0.5} className="font-display text-[clamp(3.5rem,16vw,5.5rem)] font-extrabold leading-[0.85] tracking-tighter">
          <span className="text-pink">{s.cities.length}</span> {s.cities.length === 1 ? "city" : "cities"}.
        </Up>
        <Up d={1} className="mt-4 font-serif text-4xl italic leading-tight text-lime">{s.scope === "all" ? "Countless memories." : "One unforgettable year."}</Up>
        <Up d={1.4} className="mt-6 flex flex-wrap gap-1.5">
          {s.cities.map((c) => (
            <span key={c.city} className="rounded-full border border-cream/30 px-2.5 py-1 text-xs">
              {flag(c.countryCode)} {c.city}
            </span>
          ))}
        </Up>
      </>
    ),
  });

  const top = s.mostSeenArtist;
  if (top) {
    slides.push({
      id: "top-artist",
      bg: "bg-ink text-cream",
      card: { bg: [`hsl(${top.item.hue} 70% 18%)`, "#09090C"], fg: "#F4F1EA", accent: `hsl(${top.item.hue} 100% 60%)`, kicker: "Your most-seen artist", big: top.item.name, lines: [top.count > 1 ? `${top.count} times ${period}.` : "And once was enough to change everything."], footer },
      render: () => (
        <>
          <div className="absolute inset-0 -z-10">
            <Artwork seed={top.item.hue * 7 + 3} hue={top.item.hue} src={top.item.imageUrl} />
            <div className="absolute inset-0 bg-gradient-to-t from-ink via-ink/50 to-ink/20" />
          </div>
          <Up className="font-mono text-xs uppercase tracking-[0.3em]">Your most-seen artist was</Up>
          <Up d={0.4} className="mt-2 font-display text-[clamp(3.2rem,15vw,5.5rem)] font-extrabold uppercase leading-[0.85] tracking-tighter">
            {top.item.name}
          </Up>
          {top.count > 1 && (
            <Pop d={0.9} className="mt-6 w-fit -rotate-3 rounded-full bg-lime px-5 py-2 font-display text-3xl font-extrabold text-ink">
              ×{top.count}
            </Pop>
          )}
          <Up d={1.2} className="mt-5 font-serif text-2xl italic">
            {top.count > 1 ? "Some loves are worth repeating." : "A tie at the top. They all hit different."}
          </Up>
        </>
      ),
    });
  }

  const top5 = s.topArtists.slice(0, 5);
  slides.push({
    id: "top-five",
    bg: "bg-lavender text-ink",
    card: { bg: ["#B9A6FF", "#8C74FF"], fg: "#09090C", accent: "#D4FF3A", kicker: "Top artists", big: "On repeat.", list: top5.map((a) => ({ label: a.item.name, value: `×${a.count}` })), footer },
    render: () => (
      <>
        <Up className="font-display text-6xl font-extrabold uppercase leading-none tracking-tighter">On repeat.</Up>
        <ol className="mt-6 space-y-2">
          {top5.map((a, k) => (
            <motion.li key={a.item.id} initial={{ opacity: 0, x: -40 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.3 + k * 0.18, duration: 0.6, ease }} className="flex items-center gap-3 border-b border-ink/20 pb-2">
              <span className="w-8 font-mono text-sm">{String(k + 1).padStart(2, "0")}</span>
              <div className="h-11 w-11 shrink-0 overflow-hidden rounded-full">
                <Artwork seed={a.item.hue * 7 + 3} hue={a.item.hue} variant="halo" crowd={false} />
              </div>
              <span className="flex-1 truncate font-display text-2xl font-extrabold">{a.item.name}</span>
              <span className="font-display text-2xl font-extrabold">×{a.count}</span>
            </motion.li>
          ))}
        </ol>
      </>
    ),
  });

  const bm = s.busiestMonth!;
  const maxM = Math.max(1, ...s.monthCounts);
  slides.push({
    id: "month",
    bg: "bg-pink text-ink",
    card: { bg: ["#FF4FA3", "#FF7A2F"], fg: "#09090C", accent: "#D4FF3A", kicker: "Busiest month", big: `${MONTHS_LONG[bm.month]} was your loudest month.`, lines: [`${bm.count} nights out.`], footer },
    render: () => (
      <>
        <Up className="font-display text-[clamp(4rem,19vw,6.5rem)] font-extrabold uppercase leading-[0.82] tracking-tighter">{MONTHS_LONG[bm.month]}</Up>
        <Up d={0.3} className="font-serif text-3xl italic">was your loudest month.</Up>
        <div className="mt-8 flex h-40 items-end gap-1.5">
          {s.monthCounts.map((c, k) => (
            <div key={k} className="flex h-full flex-1 flex-col justify-end">
              <motion.div initial={{ height: 0 }} animate={{ height: `${Math.max(3, (c / maxM) * 100)}%` }} transition={{ delay: 0.6 + k * 0.05, duration: 0.7, ease }} className={cn("rounded-t-[3px]", k === bm.month ? "bg-ink" : "bg-ink/25")} />
              <span className="mt-1 text-center font-mono text-[9px]">{monthShort(k)[0]}</span>
            </div>
          ))}
        </div>
        <Up d={1.4} className="mt-4 font-display text-xl font-extrabold">
          {bm.count} nights out. Sleep was optional.
        </Up>
      </>
    ),
  });

  const g = s.genres.slice(0, 4);
  if (g.length) {
    slides.push({
      id: "genre",
      bg: "bg-ink text-cream",
      card: { bg: ["#09090C", "#18181F"], fg: "#F4F1EA", accent: GENRE_COLORS[g[0].genre], kicker: "Your sound", big: g[0].genre, list: g.map((x) => ({ label: x.genre, value: `${Math.round(x.share * 100)}%` })), footer },
      render: () => (
        <>
          <Up className="font-mono text-xs uppercase tracking-[0.3em]">Your sound {period}</Up>
          <Up d={0.3} className="mt-2 font-display text-[clamp(3.2rem,14vw,5rem)] font-extrabold uppercase leading-[0.85] tracking-tighter" >
            <span style={{ color: GENRE_COLORS[g[0].genre] }}>{g[0].genre}</span>
          </Up>
          <div className="mt-8 space-y-3">
            {g.map((x, k) => (
              <div key={x.genre}>
                <div className="flex justify-between text-sm font-semibold">
                  <span>{x.genre}</span>
                  <span className="font-mono">{Math.round(x.share * 100)}%</span>
                </div>
                <div className="mt-1 h-4 overflow-hidden rounded-full bg-white/10">
                  <motion.div initial={{ width: 0 }} animate={{ width: `${x.share * 100}%` }} transition={{ delay: 0.6 + k * 0.15, duration: 0.9, ease }} className="h-full rounded-full" style={{ background: GENRE_COLORS[x.genre] }} />
                </div>
              </div>
            ))}
          </div>
        </>
      ),
    });
  }

  const comp = s.topCompanion;
  if (comp) {
    const first = comp.item.name.split(" ")[0];
    slides.push({
      id: "companion",
      bg: "bg-tangerine text-ink",
      card: { bg: ["#FF7A2F", "#FF4FA3"], fg: "#09090C", accent: "#FFD84D", kicker: "Your ride or die", big: `${first} was there for ${comp.count} of them.`, footer },
      render: () => (
        <>
          <Pop className="mb-6">
            <Avatar name={comp.item.name} hue={comp.item.hue} size={130} className="ring-4 ring-ink" />
          </Pop>
          <Up d={0.3} className="font-mono text-xs uppercase tracking-[0.3em]">Your most frequent concert companion</Up>
          <Up d={0.5} className="mt-2 font-display text-[clamp(3rem,14vw,5rem)] font-extrabold leading-[0.85] tracking-tighter">
            {first} was there for {comp.count}.
          </Up>
          <Up d={1} className="mt-4 font-serif text-2xl italic">
            {Math.round((comp.count / s.totalEvents) * 100)}% of your nights. Send them this.
          </Up>
        </>
      ),
    });
  }

  const best = s.favouriteEntry;
  const bestBody = best?.review?.body;
  if (best && bestBody) {
    slides.push({
      id: "best-night",
      bg: "bg-ink text-cream",
      card: { bg: [`hsl(${best.event.hue} 60% 20%)`, "#09090C"], fg: "#F4F1EA", accent: "#D4FF3A", kicker: "The night of nights", big: best.event.name, lines: [`“${best.review?.favouriteMoment ?? bestBody}”`], footer },
      render: () => (
        <>
          <div className="absolute inset-0 -z-10">
            <Artwork seed={best.event.hue * 13 + 1} hue={best.event.hue} src={best.event.imageUrl} />
            <div className="absolute inset-0 bg-gradient-to-t from-ink via-ink/70 to-ink/30" />
          </div>
          <Up className="font-mono text-xs uppercase tracking-[0.3em]">The night of nights</Up>
          <Up d={0.3} className="mt-2 font-display text-5xl font-extrabold uppercase leading-[0.88] tracking-tighter">
            {best.event.name}
          </Up>
          <Up d={0.5} className="mt-2 font-mono text-xs uppercase tracking-widest opacity-80">
            {best.venue.name} · {best.venue.city}
          </Up>
          <Up d={1} className="mt-6 font-serif text-2xl italic leading-snug">
            “{bestBody}”
          </Up>
        </>
      ),
    });
  }

  const p = s.personality;
  slides.push({
    id: "personality",
    bg: "text-ink",
    card: { bg: p.colors, fg: "#09090C", accent: "#F4F1EA", kicker: "Your live music personality", big: p.name, lines: [p.tagline], footer },
    render: () => (
      <>
        <div className="absolute inset-0 -z-10" style={{ background: `linear-gradient(160deg, ${p.colors[0]}, ${p.colors[1]})` }} />
        <div className="absolute -right-24 top-24 -z-10 h-80 w-80 animate-spinslow rounded-full border-[22px] border-dashed border-ink/15" />
        <Up className="font-mono text-xs uppercase tracking-[0.3em]">Your live music personality</Up>
        <Pop d={0.4} className="mt-3 font-display text-[clamp(3.4rem,16vw,5.6rem)] font-extrabold uppercase leading-[0.82] tracking-tighter">
          {p.name}
        </Pop>
        <Up d={1} className="mt-5 font-serif text-3xl italic leading-tight">
          {p.tagline}
        </Up>
        <Up d={1.4} className="mt-4 text-sm font-medium opacity-80">
          {p.description}
        </Up>
      </>
    ),
  });

  slides.push({
    id: "summary",
    bg: "bg-cream text-ink",
    card: {
      bg: ["#F4F1EA", "#E6E0D2"],
      fg: "#09090C",
      accent: "#D4FF3A",
      kicker: `${firstName}'s ${label} in live music`,
      big: `${s.totalEvents} nights.`,
      list: [
        { label: "Artists", value: String(s.uniqueArtists) },
        { label: "Festivals", value: String(s.festivals) },
        { label: "Cities", value: String(s.cities.length) },
        { label: "Countries", value: String(s.countries.length) },
        ...(top ? [{ label: top.item.name, value: `×${top.count}` }] : []),
      ],
      footer,
    },
    render: () => (
      <>
        <Up className="font-mono text-xs uppercase tracking-[0.3em]">{label} · the whole story</Up>
        <div className="mt-4 grid grid-cols-2 gap-2">
          {[
            { l: "Nights", v: s.totalEvents, c: "bg-lime" },
            { l: "Artists", v: s.uniqueArtists, c: "bg-lavender" },
            { l: "Festivals", v: s.festivals, c: "bg-pink" },
            { l: "Cities", v: s.cities.length, c: "bg-ink text-cream" },
          ].map((t, k) => (
            <Pop key={t.l} d={0.15 + k * 0.12} className={cn("rounded-[4px] p-3", t.c)}>
              <div className="font-mono text-[10px] uppercase tracking-widest opacity-70">{t.l}</div>
              <div className="font-display text-6xl font-extrabold leading-none tracking-tighter">{t.v}</div>
            </Pop>
          ))}
        </div>
        {top && (
          <Up d={0.8} className="mt-3 rounded-[4px] border-2 border-ink p-3">
            <div className="font-mono text-[10px] uppercase tracking-widest opacity-70">Most seen</div>
            <div className="font-display text-2xl font-extrabold">
              {top.item.name} ×{top.count}
            </div>
          </Up>
        )}
        <Up d={1} className="mt-3 rounded-[4px] p-3" >
          <div className="font-mono text-[10px] uppercase tracking-widest opacity-70">Personality</div>
          <div className="font-display text-2xl font-extrabold">{p.name}</div>
        </Up>
        <Up d={1.2} className="mt-2 font-serif text-xl italic">
          The music ends. The memories don&apos;t.
        </Up>
      </>
    ),
  });

  return slides;
}
