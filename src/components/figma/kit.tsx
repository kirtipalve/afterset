"use client";

/**
 * Building blocks ported from the approved Figma export (design/figma-export/src/App.tsx).
 * Class names, sizes, colours and motion ids are kept exactly as exported; only the data
 * source changed (real diary entries instead of the Figma sample records).
 */
import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import type { CSSProperties, ReactNode } from "react";
import { photoStyle } from "@/components/ui";
import type { EventType } from "@/lib/types";

export const ASSETS = "/assets";

/** One show as the Figma components draw it. Built from an Entry by toShow() in adapt.ts. */
export type Show = {
  id: string;
  artist: string;
  date: string;
  city: string;
  venue?: string;
  dateLabel?: string;
  /** Artwork URL: chosen cover, event poster, artist photo or uploaded photo. */
  image?: string;
  /** Sample-diary photos are crops of a contact sheet rather than a URL. */
  artSeed?: number;
  title?: string;
  color?: string;
  size?: number;
  rating?: number;
  favourite?: boolean;
  status: "attended" | "going" | "wishlist";
  href: string;
  type: EventType;
  artists: string[];
  tags: string[];
};

export const icon = {
  wave: "0a09ba8ebbce717d.svg", sideWave: "63cdde67c94155ce.svg", log: "7421cc10ff3eec41.svg",
  home: "02ecbbd525de69b9.svg", diary: "a459265f72ec9822.svg", stats: "cf7d34e311648489.svg",
  settings: "8853d8c411c41197.svg", profile: "42ee6c72f10aaea0.svg",
  search: "64e270e2379e406d.svg", filter: "c09dfcab9c40ec5f.svg", grid: "fae0d61935fb3a5d.svg",
  gridOff: "4b364f07fce18298.svg", timeline: "e390829c04816ae8.svg",
  calendar: "b21e882465054643.svg", calendarOn: "4586a7b8aa4e34ca.svg",
};

export const light = "inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-[9px] border border-[#8dafb991] bg-[#f0f5f4] px-3.5 text-[13px] font-heavy font-extrabold whitespace-nowrap text-[#2b2130] transition-colors duration-180 hover:border-[#e8a6c484] hover:bg-[#f6dde9]";
export const dark = "inline-flex min-h-11 cursor-pointer items-center justify-center rounded-lg border border-[#49404d] bg-[#252027] px-3.5 font-strong text-[13px] font-bold whitespace-nowrap text-ink hover:bg-[#342a38]";
export const field = "min-h-11 w-full rounded-lg bg-[#121e2b] px-3.5 text-sm text-ink outline-offset-[-2px]";
export const sec = "font-heavy text-[24px] font-extrabold leading-[1.25] tracking-[-.25px] lg:text-[25px]";
export const toolbar = "grid size-11 shrink-0 cursor-pointer place-items-center rounded-lg hover:bg-panel aria-pressed:bg-panel";

export const format = (date: Date, options: Intl.DateTimeFormatOptions) => date.toLocaleDateString("en-GB", options);
export const toDate = (date: string) => new Date(`${date}T12:00:00`);
export const isoDay = (date: Date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
export const shortDate = (show: Show) => show.dateLabel || format(toDate(show.date), { day: "numeric", month: "short" });
export const diaryDate = (show: Show) => show.dateLabel || format(toDate(show.date), { day: "2-digit", month: "short" });
export const venueLabel = (show: Show) => [show.venue, show.city].filter(Boolean).join(", ");
export const orderDate = (a: Show, b: Show) => a.date.localeCompare(b.date);
export const nameOf = (word: string) => word.slice(0, 1).toUpperCase() + word.slice(1);
const isImageUrl = (file: string) => /^(https?:|data:|blob:|\/)/.test(file);
export const source = (file: string) => (isImageUrl(file) ? file : `${ASSETS}/${file}`);

export function Image({ file, className, fallback, eager }: { file?: string; className?: string; fallback?: string; eager?: boolean }) {
  const [failed, setFailed] = useState<string>();
  const url = file && source(file);
  if (!url || failed === url) return fallback ? <span className={`grid place-items-center bg-panel px-2 text-center text-sm text-muted ${className ?? ""}`}>{fallback}</span> : null;
  // eslint-disable-next-line @next/next/no-img-element
  return <img alt="" src={url} loading={eager ? "eager" : undefined} className={className} onError={() => setFailed(url)} />;
}

const artClass = "absolute inset-0 size-full object-cover transition-transform duration-180 ease-out group-hover:-translate-y-[.42%] group-hover:scale-[1.02083] group-focus-visible:scale-[1.02083]";

/** A show's artwork. Never invents official art: with none, the panel colour shows through. */
function Art({ show, fallback }: { show: Show; fallback?: string }) {
  if (show.image) return <Image file={show.image} eager className={artClass} fallback={fallback} />;
  if (show.artSeed !== undefined) return <span aria-hidden="true" className={`block ${artClass}`} style={photoStyle({ artSeed: show.artSeed })} />;
  return fallback ? <span className={`grid place-items-center bg-panel px-2 text-center text-sm text-muted ${artClass}`}>{fallback}</span> : null;
}

/* ------------------------------------------------------------------ aura */

const auraX = [
  [0, 75.6, 130.943, 151.2, 130.943, 75.6, 0, -75.6, -130.943, -151.2, -130.943, -75.6, 0],
  [0, -55.652, -131.365, -206.85, -261.882, -281.715, -261.035, -205.382, -129.67, -54.185, 0.847, 20.68, 0],
  [0, -19.408, 1.695, 57.655, 133.477, 208.845, 263.565, 282.973, 261.87, 205.91, 130.087, 54.719, 0],
];
const auraY = [
  [0, -12.058, -45, -90, -135, -167.942, -180, -167.942, -135, -90, -45, -12.058, 0],
  [0, -32.757, -44.562, -32.253, 0.874, 45.941, 90.872, 123.629, 135.435, 123.125, 89.999, 44.932, 0],
  [0, 45.132, 89.994, 122.565, 134.118, 121.556, 88.247, 43.115, -1.747, -34.318, -45.871, -33.309, 0],
];
const glows = [
  { rgb: "53 107 184", public: [13.96, -33.33, 107.64, 161.11, 0.73], home: [19.03, -60.1, 93.75, 164.53, 0.72], motion: "22:2486" },
  { rgb: "38 135 138", public: [-35.42, 5.89, 101.39, 140, 0.61], home: [-25.14, -68.97, 75, 158.13, 0.46], motion: "22:2513" },
  { rgb: "102 140 220", public: [37.85, -21.56, 69.44, 134.44, 0.34], home: [51.81, -70.2, 68.75, 151.97, 0.37], motion: "22:2540" },
];
const publicVeil = "linear-gradient(180deg,#1019242e 0%,#10192405 27%,#1019240f 58%,#1019244f 100%)";
const homeVeil = "linear-gradient(180deg,transparent 0%,#10192405 36%,#101924f2 85%,#101924 100%)";

export function Aura({ home, reveal }: { home?: boolean; reveal?: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const reduced = matchMedia("(prefers-reduced-motion: reduce)");
    const desktop = matchMedia("(min-width: 1024px)");
    const mobile = matchMedia("(max-width: 639px)");
    let animations: Animation[] = [];
    const sync = () => {
      animations.forEach((animation) => animation.cancel());
      animations = [];
      if (reduced.matches || (home && (desktop.matches || reveal))) return;
      const sx = home ? (mobile.matches ? 0.16766 : 0.33016) : 1;
      const sy = home ? (mobile.matches ? 0.29067 : 0.38667) : 1;
      ref.current?.querySelectorAll("[data-aura-layer]").forEach((layer, i) => {
        animations.push(layer.animate(auraX[i].map((x, k) => ({ translate: `${x * sx}px ${auraY[i][k] * sy}px`, offset: k / 12 })), { duration: 18000, iterations: Infinity, fill: "both" }));
      });
    };
    sync();
    const queries = [reduced, desktop, mobile];
    queries.forEach((query) => query.addEventListener("change", sync));
    return () => {
      queries.forEach((query) => query.removeEventListener("change", sync));
      animations.forEach((animation) => animation.cancel());
    };
  }, [home, reveal]);
  return (
    <div ref={ref} aria-hidden="true" data-reveal-motion={reveal ? "34:1168" : undefined}
      className={`pointer-events-none absolute inset-x-0 top-0 overflow-hidden ${home ? "h-[218px] sm:h-[290px] lg:h-[340px]" : "h-full"}`}>
      {glows.map((glow) => {
        const [left, top, width, height, alpha] = home ? glow.home : glow.public;
        const tone = (a: number) => `rgb(${glow.rgb} / ${a})`;
        return <div key={glow.motion} data-aura-layer="" data-home-motion={home && !reveal ? glow.motion : undefined} className="absolute"
          style={{ left: `${left}%`, top: `${top}%`, width: `${width}%`, height: `${height}%`, backgroundImage: `radial-gradient(ellipse closest-side, ${tone(alpha)}, ${tone(alpha * 0.66)} 43%, ${tone(alpha * 0.2)} 75%, ${tone(0)})` }} />;
      })}
      <div className="absolute inset-0" style={{ backgroundImage: home ? homeVeil : publicVeil }} />
    </div>
  );
}

/* ---------------------------------------------------------------- posters */

export function Stars({ rating }: { rating?: number }) {
  if (!rating) return null;
  const full = Math.floor(rating);
  const half = rating - full >= 0.5;
  return (
    <span className="shrink-0 font-symbols text-[11px] tracking-[.3px] text-ice" aria-label={`${rating} out of 5 stars`}>
      {"★".repeat(full)}{half ? "½" : ""}{"☆".repeat(5 - full - (half ? 1 : 0))}
    </span>
  );
}

export type Variant = "upcoming" | "recent" | "grid" | "timeline";

export function Poster({ show, variant, number }: { show: Show; variant: Variant; number?: number }) {
  const landscape = variant === "upcoming" || variant === "recent";
  return (
    <div className={`relative isolate overflow-hidden rounded-[7px] bg-panel ${variant === "upcoming" ? "aspect-[240/126] sm:max-lg:aspect-[144/98]" : variant === "recent" ? "aspect-[170/91] sm:max-lg:aspect-[144/112] lg:aspect-[240/134]" : variant === "timeline" ? "aspect-square w-16 shrink-0" : "aspect-[185/242] rounded-[5px]"}`}>
      <Art show={show} fallback={landscape || variant === "timeline" ? undefined : show.title || show.artist} />
      {landscape && <>
        <div className="absolute inset-0 bg-linear-to-b from-[#14131612] to-[#141316c9]" />
        <span className="absolute inset-x-[11px] top-[10px] hidden font-strong text-[8px] font-bold tracking-[.7px] lg:block" style={{ color: show.color }}>{variant === "upcoming" ? "LIVE SERIES" : "AFTERSET ARCHIVE"} &nbsp;/&nbsp; {String(number ?? 1).padStart(2, "0")}</span>
        <PosterTitle text={show.title || show.artist} color={show.color} size={show.size ?? 28} />
      </>}
    </div>
  );
}

/** Figma's artwork titles always sit on one line: long names step down from the frame's size
 *  (28px) the way the exported cards do (22–24px), and only an extreme name is cut short. */
function PosterTitle({ text, color, size }: { text: string; color?: string; size: number }) {
  const ref = useRef<HTMLSpanElement>(null);
  const [fitted, setFitted] = useState(size);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const fit = () => {
      let next = size;
      el.style.setProperty("--show-size", `${next}px`);
      while (next > 16 && el.scrollWidth > el.clientWidth + 1) {
        next -= 1;
        el.style.setProperty("--show-size", `${next}px`);
      }
      setFitted(next);
    };
    fit();
    const observer = new ResizeObserver(fit);
    observer.observe(el.parentElement ?? el); // the artwork, whose size never depends on the title
    return () => observer.disconnect();
  }, [text, size]);
  return <span ref={ref} className="absolute inset-x-2 bottom-2 truncate font-heavy text-[13px] leading-tight font-extrabold tracking-[-.01em] lg:inset-x-[11px] lg:bottom-3 lg:text-(length:--show-size)"
    style={{ color, "--show-size": `${fitted}px` } as CSSProperties}>{text}</span>;
}

export function ShowCard({ show, variant, index, revealId, open, relative }: { show: Show; variant: Variant; index?: number; revealId?: string; open: (show: Show) => void; relative?: string }) {
  const timeline = variant === "timeline";
  const upcoming = variant === "upcoming";
  return (
    <button type="button" onClick={() => open(show)} data-reveal-motion={revealId}
      className={`group min-w-0 cursor-pointer text-left font-strong font-bold ${timeline ? "flex w-full items-center gap-4 rounded-lg bg-panel p-3" : "block w-full rounded-[7px]"}`}>
      <Poster show={show} variant={variant} number={(index ?? 0) + 1} />
      {upcoming ? <div className="mt-1 space-y-0.5">
        <div className="flex flex-wrap items-center gap-x-2 text-[13px] tracking-[.35px]"><time dateTime={show.date}>{shortDate(show)}</time>{relative && <span className="text-[11px] tracking-normal text-ice">{relative}</span>}</div>
        <div className="font-regular text-[11px] font-normal tracking-[-.1px] text-muted">{venueLabel(show)}</div>
        <div className="text-[14px] tracking-[-.14px]">{show.artist}</div>
      </div> : <div className={timeline ? "min-w-0 flex-1" : "mt-1.5"}>
        <div className={`flex flex-wrap items-center justify-between gap-x-1 text-[14px] leading-tight tracking-[-.14px] ${variant === "recent" ? "lg:text-[15px]" : ""}`}><span>{show.artist}</span>{variant !== "recent" && <Stars rating={show.rating} />}</div>
        <div className="mt-0.5 font-regular text-[11px] font-normal tracking-[.4px] text-muted"><time dateTime={show.date}>{diaryDate(show)}</time> · {variant === "recent" ? <><span className="hidden lg:inline">{show.venue && `${show.venue}, `}</span>{show.city}</> : show.city}</div>
        {variant === "recent" && <Stars rating={show.rating} />}
      </div>}
    </button>
  );
}

/* ----------------------------------------------------------- small pieces */

export function LogButton({ onClick, revealId }: { onClick: () => void; revealId?: string }) {
  return <button type="button" data-reveal-motion={revealId} onClick={onClick} className={`${light} w-[130px] shrink-0`}><Image file={icon.log} />Log a show</button>;
}

export function Metrics({ metrics, revealId }: { metrics: number[]; revealId?: string }) {
  return (
    <dl data-reveal-motion={revealId} className="flex gap-8 sm:gap-10 lg:gap-[34px]">
      {["Shows", "Artists", "Cities"].map((label, i) => <div key={label} className="flex min-w-[46px] flex-col-reverse">
        <dt className="font-strong text-[11px] font-bold tracking-[.6px] text-muted lg:font-regular lg:text-xs lg:font-normal lg:tracking-[-.12px]">{label}</dt>
        <dd className="font-strong text-[25px] leading-tight font-bold lg:text-[29px]">{metrics[i]}</dd>
      </div>)}
    </dl>
  );
}

export function Orbit({ reveal }: { reveal: boolean }) {
  return (
    <div aria-hidden="true" data-reveal-motion={reveal ? "34:1276" : undefined} data-home-motion={reveal ? undefined : "2:140"} className="pointer-events-none absolute right-[134px] top-3 hidden h-[160px] w-[278px] overflow-hidden lg:block">
      {reveal ? <Image file="1a4e387d1dbb2438.svg" /> : <>
        <Image file="bdce98906de7423e.svg" className="absolute -top-[23.9px] left-[4.95px] max-w-none" />
        <Image file="c575d1bf298fdad0.svg" className="absolute top-[47px] left-[215px]" />
        <Image file="cfbb133f59aa7428.svg" className="absolute top-[104.5px] left-[63.5px]" />
        <span className="absolute top-[76px] left-[234px]" data-home-motion="22:2577"><Image file="d36aed5adf8e94e7.svg" /></span>
      </>}
    </div>
  );
}

export function Dialog({ title, close, children, wide }: { title: string; close: () => void; children: ReactNode; wide?: boolean }) {
  const id = useId();
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const element = ref.current;
    const previous = document.activeElement;
    element?.showModal();
    return () => {
      element?.close();
      if (previous instanceof HTMLElement && previous.isConnected) previous.focus();
    };
  }, []);
  return (
    <dialog ref={ref} aria-labelledby={id} onCancel={(event) => { event.preventDefault(); close(); }}
      className={`fixed inset-0 m-auto max-h-[calc(100dvh-2rem)] ${wide ? "w-[min(640px,calc(100%-2rem))]" : "w-[min(480px,calc(100%-2rem))]"} overflow-auto rounded-[18px] bg-panel px-5 pt-4 pb-6 text-ink shadow-2xl backdrop:bg-[#0a1018b8] sm:px-7`}>
      <header className="mb-3 flex items-center justify-between gap-2"><h2 id={id} className={sec}>{title}</h2>
        <button type="button" className={`${toolbar} text-[23px]`} aria-label="Close" onClick={close}>×</button></header>
      {children}
    </dialog>
  );
}
