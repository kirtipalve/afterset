"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useMemo } from "react";
import { getFacts, musicDna, showYears, type Dna, type Facts, type Scope } from "@/lib/insights";
import type { Entry, Library } from "@/lib/types";
import { MONTHS_LONG } from "@/lib/util";
import { toShow } from "./adapt";
import { LogShowButton } from "./LogShow";
import { ShowCard, Stars, format, toDate, type Show } from "./kit";
import { ARCHETYPE_LOOK, EMPTY_CELL, Kicker, LOOKS, Motif, RAMP, SERIES, SERIES_OTHER, SrTable, lookStyle, rise, useTip, type Look } from "./StatsKit";
import { SubNav } from "./SubNav";
import Wrapped from "./Wrapped";

export const SECTIONS = [
  { key: "dna", label: "Music DNA" },
  { key: "numbers", label: "By the Numbers" },
  { key: "wrapped", label: "Wrapped" },
] as const;
export type Section = (typeof SECTIONS)[number]["key"];

const n = (x: number) => x.toLocaleString("en-GB");
const plural = (x: number, one: string, many = `${one}s`) => `${n(x)} ${x === 1 ? one : many}`;
const day = (iso: string, year = true) => format(toDate(iso), year ? { day: "numeric", month: "short", year: "numeric" } : { day: "numeric", month: "short" });
const card = "relative isolate overflow-hidden rounded-[14px] p-5 lg:p-6";
const display = "font-heavy font-extrabold tracking-[-.05em]";

export default function Stats({ lib, owner, u, scope }: { lib: Library; owner: boolean; u: string; scope: Scope }) {
  const sp = useSearchParams();
  const section: Section = SECTIONS.find((s) => s.key === sp.get("section"))?.key ?? "dna";
  const years = useMemo(() => showYears(lib), [lib]);
  const q = (s: Section) => (s === "dna" ? "" : `?section=${s}`);
  const base = `/${u}/stats`;

  return (
    <div>
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="font-heavy text-[35px] leading-[1.15] font-extrabold tracking-[-.04em] lg:text-[43px]">Stats</h1>
          <p className="mt-1 text-[13px] text-muted">From the shows in your diary. Nothing from streaming.</p>
        </div>
        {owner && <LogShowButton />}
      </header>
      <SubNav label="Stats sections" active={SECTIONS.find((s) => s.key === section)!.label}
        items={SECTIONS.map((s) => ({ label: s.label, href: `${base}${scope === "all" || s.key === "wrapped" ? "" : `/${scope}`}${q(s.key)}` }))} />

      {section === "wrapped" ? <Wrapped lib={lib} u={u} years={years} scope={scope} />
        : <>
          {years.length > 0 && (
            <nav aria-label="Period" className="-mt-2 mb-6 flex flex-wrap gap-1.5">
              {(["all", ...years] as Scope[]).map((y) => (
                <Link key={y} href={`${base}${y === "all" ? "" : `/${y}`}${q(section)}`} scroll={false} aria-current={scope === y ? "page" : undefined}
                  className="inline-flex min-h-11 items-center rounded-full bg-panel px-4 font-strong text-[12px] font-bold text-muted transition-colors hover:text-ink aria-[current=page]:bg-ice aria-[current=page]:text-night">
                  {y === "all" ? "All time" : y}
                </Link>
              ))}
            </nav>
          )}
          {section === "dna" ? <MusicDna lib={lib} scope={scope} owner={owner} /> : <Numbers lib={lib} scope={scope} u={u} />}
        </>}
    </div>
  );
}

function Empty({ title, body, owner }: { title: string; body: string; owner?: boolean }) {
  return (
    <div className={`${card} grid min-h-[260px] place-items-center bg-panel text-center`}>
      <div className="max-w-[420px]">
        <h2 className={`${display} text-[28px]`}>{title}</h2>
        <p className="mt-2 text-[14px] text-muted">{body}</p>
        {owner && <div className="mt-5 flex justify-center"><LogShowButton /></div>}
      </div>
    </div>
  );
}

/* =============================================================== Music DNA */

function MusicDna({ lib, scope, owner }: { lib: Library; scope: Scope; owner: boolean }) {
  const dna = useMemo(() => musicDna(lib, scope), [lib, scope]);
  const f = dna.facts;
  if (!f.shows) return <Empty title={scope === "all" ? "No shows yet" : `No shows in ${scope}`} body="Your Music DNA appears once you’ve logged a few shows." owner={owner} />;
  if (!dna.ready || !dna.archetype)
    return <Empty title="Too early to tell" body={`Your Music DNA needs at least three shows${scope === "all" ? "" : ` in ${scope}`}. You have ${plural(f.shows, "show")} so far.`} owner={owner} />;
  const a = dna.archetype;
  const look = ARCHETYPE_LOOK[a.key];
  return (
    <div className="space-y-4 lg:space-y-5">
      <section aria-labelledby="dna-title" className={`${card} min-h-[340px] lg:grid lg:grid-cols-[1fr_300px] lg:gap-6 lg:p-9`} style={{ ...lookStyle(look), ...rise(0) }}>
        <Motif kind={a.key} className="pointer-events-none absolute -right-16 -bottom-16 size-[260px] opacity-60 lg:static lg:order-2 lg:m-auto lg:size-[280px] lg:opacity-100" />
        <div className="relative">
          <Kicker>Your Music DNA · {scope === "all" ? "All time" : scope}</Kicker>
          <h2 id="dna-title" className={`${display} mt-4 text-[clamp(44px,11vw,84px)] leading-[.95]`}>{a.name}</h2>
          <p className="mt-3 font-strong text-[18px] font-bold lg:text-[20px]">{a.tagline}</p>
          <p className="mt-4 max-w-[560px] text-[14px] leading-relaxed lg:text-[15px]" style={{ color: look.soft }}>{dna.explanation}</p>
          {dna.runnerUp && <p className="mt-5 inline-flex rounded-full px-3 py-1.5 font-strong text-[12px] font-bold" style={{ boxShadow: `inset 0 0 0 1px ${look.line}` }}>With a streak of {dna.runnerUp.name}</p>}
        </div>
      </section>

      <div className="grid gap-4 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-5">
        <Fingerprint dna={dna} />
        <ArchetypeScores dna={dna} />
      </div>

      <Distinctive f={f} scope={scope} />
      <p className="pt-2 text-[12px] text-muted">Music DNA reads only the shows you logged as attended: where, when, who you saw and how often. It never uses streaming or listening data.</p>
    </div>
  );
}

/** Five-sided fingerprint: exploration, diversity, travel, loyalty, frequency. */
function Fingerprint({ dna }: { dna: Dna }) {
  const { box, bind, node } = useTip();
  const dims = dna.dimensions;
  const C = 150, R = 104;
  const pt = (i: number, v: number) => {
    const ang = -Math.PI / 2 + (i * 2 * Math.PI) / dims.length;
    return [C + Math.cos(ang) * R * v, C + Math.sin(ang) * R * v] as const;
  };
  const poly = (v: (i: number) => number) => dims.map((_, i) => pt(i, v(i)).join(",")).join(" ");
  return (
    <section aria-labelledby="fp-title" className={`${card} bg-panel`} style={rise(1)}>
      <Kicker className="text-ice">Fingerprint</Kicker>
      <h2 id="fp-title" className="mt-1 font-heavy text-[22px] font-extrabold tracking-[-.02em]">Five sides of how you go out</h2>
      <div ref={box} className="relative mx-auto mt-2 max-w-[400px]">
        <svg viewBox="-56 -6 412 316" className="w-full overflow-visible" role="group" aria-label="Fingerprint chart">
          {[0.25, 0.5, 0.75, 1].map((r) => <polygon key={r} points={poly(() => r)} fill="none" stroke="#f0f5f4" strokeOpacity={r === 1 ? 0.22 : 0.09} />)}
          {dims.map((_, i) => <line key={i} x1={C} y1={C} x2={pt(i, 1)[0]} y2={pt(i, 1)[1]} stroke="#f0f5f4" strokeOpacity=".09" />)}
          <g style={{ animation: "stats-grow 1s cubic-bezier(.2,.7,.2,1) both", animationDelay: "300ms", transformOrigin: `${C}px ${C}px` }}>
            <polygon points={poly((i) => Math.max(0.04, dims[i].value))} fill="#b8eeef" fillOpacity=".2" stroke="#b8eeef" strokeWidth="2" strokeLinejoin="round" />
            {dims.map((d, i) => {
              const [x, y] = pt(i, Math.max(0.04, d.value));
              return <circle key={d.key} cx={x} cy={y} r="5" fill="#b8eeef" stroke="#182432" strokeWidth="2" className="cursor-default outline-none focus-visible:stroke-ink" {...bind(`${d.label} ${Math.round(d.value * 100)}: ${d.detail}`, true)} />;
            })}
          </g>
          {dims.map((d, i) => {
            const [x, y] = pt(i, 1.24);
            return (
              <text key={d.key} x={x} y={y} textAnchor={Math.abs(x - C) < 8 ? "middle" : x > C ? "start" : "end"} dominantBaseline="middle" className="fill-ink font-strong text-[11px] font-bold">
                {d.label} <tspan className="fill-muted font-regular font-normal">{Math.round(d.value * 100)}</tspan>
              </text>
            );
          })}
        </svg>
        {node}
      </div>
      <dl className="mt-3 space-y-2.5">
        {dims.map((d) => (
          <div key={d.key} className="grid grid-cols-[86px_1fr] gap-3 text-[12px]">
            <dt className="font-strong font-bold">{d.label}</dt>
            <dd className="text-muted">{d.detail}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

function ArchetypeScores({ dna }: { dna: Dna }) {
  const rows = (Object.keys(dna.scores) as (keyof Dna["scores"])[]).map((k) => ({ k, v: dna.scores[k] }));
  rows.sort((a, b) => (b.v ?? -1) - (a.v ?? -1));
  const names: Record<string, [string, string]> = {
    nomad: ["Sonic Nomad", "cities and countries"],
    loyalist: ["The Loyalist", "artists you go back to"],
    hopper: ["Genre Hopper", "the spread of genres"],
    festival: ["Festival Native", "festivals"],
    underground: ["Underground Explorer", "small rooms"],
  };
  return (
    <section aria-labelledby="types-title" className={`${card} bg-panel`} style={rise(2)}>
      <Kicker className="text-ice">All five types</Kicker>
      <h2 id="types-title" className="mt-1 font-heavy text-[22px] font-extrabold tracking-[-.02em]">How close you are to each</h2>
      <ul className="mt-5 space-y-3">
        {rows.map(({ k, v }, i) => {
          const look = ARCHETYPE_LOOK[k];
          const top = i === 0;
          return (
            <li key={k} className={`flex items-center gap-4 rounded-[12px] p-3 lg:p-4 ${top ? "" : "bg-[#1c2a3a]"}`} style={top ? lookStyle(look) : undefined}>
              <Motif kind={k} className={`size-12 shrink-0 ${top ? "" : "text-ice opacity-70"}`} />
              <div className="min-w-0 flex-1">
                <div className="flex items-baseline justify-between gap-2">
                  <span className="font-strong text-[14px] font-bold">{names[k][0]}</span>
                  <span className="font-heavy text-[18px] font-extrabold tabular-nums">{v === null ? "–" : Math.round(v * 100)}</span>
                </div>
                <span className={`text-[11px] ${top ? "" : "text-muted"}`} style={top ? { color: look.soft } : undefined}>
                  {v === null ? (k === "hopper" ? "Not enough genre data on your sets" : "Not enough venue sizes to judge") : `Based on ${names[k][1]}`}
                </span>
                {v !== null && (
                  <div className="mt-2 h-1.5 overflow-hidden rounded-full" style={{ background: top ? look.line : "#2a394a" }}>
                    <div className="h-full origin-left rounded-full" style={{ width: `${Math.max(3, v * 100)}%`, background: top ? look.ink : "#b8eeef", animation: "stats-progress 1s cubic-bezier(.2,.7,.2,1) both", animationDelay: `${400 + i * 90}ms` }} />
                  </div>
                )}
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

/** Small editorial cards on what is particular to this diary. Only the ones the data supports. */
function Distinctive({ f, scope }: { f: Facts; scope: Scope }) {
  const cards: { look: Look; k: string; big: string; title: string; sub: string }[] = [];
  if (f.topArtist) {
    const total = scope === "all" ? f.topArtist.count : f.topArtist.total;
    cards.push({ look: LOOKS.ice, k: "Your constant", big: `${total}×`, title: f.topArtist.artist.name, sub: `First seen ${day(f.topArtist.first.event.startDate)} ${f.topArtist.first.venue ? `at ${f.topArtist.first.venue.name}` : f.topArtist.first.place.city ? `in ${f.topArtist.first.place.city}` : ""}`.trim() });
  }
  if (f.farthest && f.home) cards.push({ look: LOOKS.blue, k: "Furthest from home", big: `${n(f.farthest.km)} km`, title: f.farthest.entry.place.city, sub: `${f.farthest.entry.event.name} · straight-line distance from ${f.home.city}` });
  const biggest = [...f.entries].sort((a, b) => b.performances.length - a.performances.length)[0];
  if (biggest && biggest.performances.length >= 3) cards.push({ look: LOOKS.peach, k: "Biggest day out", big: `${biggest.performances.length} sets`, title: biggest.event.name, sub: day(biggest.event.startDate) });
  const first = f.entries[0];
  if (first) cards.push({ look: LOOKS.lime, k: scope === "all" ? "Where it started" : `First show of ${scope}`, big: day(first.event.startDate, false), title: first.artists[0]?.name ?? first.event.name, sub: `${[first.venue?.name, first.place.city].filter(Boolean).join(", ")}${scope === "all" ? ` · ${first.event.startDate.slice(0, 4)}` : ""}` });
  if (f.topCompanion && cards.length < 4) cards.push({ look: LOOKS.sky, k: "Best company", big: `${f.topCompanion.count}`, title: f.topCompanion.name, sub: "shows together" });
  if (!cards.length) return null;
  return (
    <section aria-label="What makes your diary yours" className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4 lg:gap-5">
      {cards.slice(0, 4).map((c, i) => (
        <article key={c.k} className={`${card} flex min-h-[210px] flex-col`} style={{ ...lookStyle(c.look), ...rise(3 + i) }}>
          <Kicker>{c.k}</Kicker>
          <strong className={`${display} mt-auto pt-6 text-[44px] leading-none`}>{c.big}</strong>
          <span className="mt-3 font-strong text-[16px] leading-tight font-bold">{c.title}</span>
          <span className="mt-1 text-[12px]" style={{ color: c.look.soft }}>{c.sub}</span>
        </article>
      ))}
    </section>
  );
}

/* ========================================================== By the Numbers */

function Numbers({ lib, scope, u }: { lib: Library; scope: Scope; u: string }) {
  const f = useMemo(() => getFacts(lib, scope), [lib, scope]);
  if (!f.shows) return <Empty title={scope === "all" ? "No shows yet" : `No shows in ${scope}`} body="Numbers fill in as you log shows." />;
  const label = scope === "all" ? "All time" : String(scope);
  const venueCount = new Set(f.entries.flatMap((e) => (e.venue ? [e.venue.id] : []))).size;
  let i = 0;
  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4 lg:gap-5">
      <Hero f={f} label={label} i={i++} />
      {f.topArtist && (
        <article className={`${card} flex min-h-[200px] flex-col`} style={{ ...lookStyle(LOOKS.ice), ...rise(i++) }}>
          <Kicker>Most seen</Kicker>
          <Tally count={f.topArtist.count} />
          <strong className={`${display} mt-auto pt-4 text-[26px] leading-tight`}>{f.topArtist.artist.name}</strong>
          <span className="mt-1 text-[12px]" style={{ color: LOOKS.ice.soft }}>{plural(f.topArtist.count, "show")}{scope === "all" ? "" : ` in ${scope}`}</span>
        </article>
      )}
      {!f.topArtist && (
        <article className={`${card} flex min-h-[200px] flex-col`} style={{ ...lookStyle(LOOKS.ice), ...rise(i++) }}>
          <Kicker>Artists</Kicker>
          <strong className={`${display} mt-3 text-[56px] leading-none`}>{f.artists.length}</strong>
          <span className="mt-auto pt-4 font-strong text-[16px] leading-tight font-bold">{f.artists.length === 1 ? "One artist" : "No one twice"}</span>
          <span className="mt-1 text-[12px]" style={{ color: LOOKS.ice.soft }}>{scope === "all" ? "Every artist you’ve seen, once each" : `Every artist in ${scope} was a one-off`}</span>
        </article>
      )}
      {!f.topVenue && (
        <article className={`${card} flex min-h-[200px] flex-col`} style={{ ...lookStyle(LOOKS.blush), ...rise(i++) }}>
          <Kicker>Venues</Kicker>
          <strong className={`${display} mt-3 text-[56px] leading-none`}>{venueCount}</strong>
          <span className="mt-auto pt-4 font-strong text-[16px] leading-tight font-bold">{venueCount === 0 ? "None logged yet" : venueCount === 1 ? "One room" : "A different room every time"}</span>
          <span className="mt-1 text-[12px]" style={{ color: LOOKS.blush.soft }}>{venueCount === 0 ? "Venues are optional. Add one to a show to see it here." : `No venue twice${scope === "all" ? "" : ` in ${scope}`}`}</span>
        </article>
      )}
      {f.topVenue && (
        <article className={`${card} flex min-h-[200px] flex-col`} style={{ ...lookStyle(LOOKS.blush), ...rise(i++) }}>
          <Kicker>Most visited venue</Kicker>
          <strong className={`${display} mt-3 text-[56px] leading-none`}>{f.topVenue.count}×</strong>
          <strong className="mt-auto pt-4 font-heavy text-[20px] leading-tight font-extrabold tracking-[-.02em]">{f.topVenue.venue.name}</strong>
          <span className="mt-1 text-[12px]" style={{ color: LOOKS.blush.soft }}>{f.topVenue.venue.city}</span>
        </article>
      )}
      <RepeatRing f={f} i={i++} />
      <MonthDial f={f} scope={scope} i={i++} />
      {f.cities.length > 0 && <CityMap f={f} i={i++} />}
      {f.longestGap && <Gap f={f} u={u} i={i++} />}
      <NewArtists f={f} scope={scope} i={i++} />
      {f.genres.reliable && f.genres.shares.length >= 2 && <Genres f={f} i={i++} />}
      <Pattern f={f} scope={scope} i={i++} />
      {f.rated.length > 0 && <Memories lib={lib} f={f} u={u} i={i++} />}
    </div>
  );
}

function Hero({ f, label, i }: { f: Facts; label: string; i: number }) {
  return (
    <section aria-label={`${label}: ${f.shows} shows`} className={`${card} flex min-h-[300px] flex-col sm:col-span-2 lg:row-span-2 lg:p-8`} style={{ ...lookStyle(LOOKS.blue), ...rise(i) }}>
      <Kicker>{label}</Kicker>
      <strong className={`${display} mt-3 text-[clamp(96px,22vw,168px)] leading-[.85]`}>{n(f.shows)}</strong>
      <span className="font-heavy text-[26px] font-extrabold tracking-[-.03em]">{f.shows === 1 ? "show" : "shows"}</span>
      <p className="mt-4 max-w-[420px] text-[15px] leading-relaxed" style={{ color: LOOKS.blue.soft }}>
        {plural(f.artists.length, "artist")}, {plural(f.festivals.length, "festival")}, {plural(f.cities.length, "city", "cities")} in {plural(f.countries.length, "country", "countries")}.
      </p>
      <div aria-hidden="true" className="mt-auto flex flex-wrap gap-1.5 pt-6">
        {f.entries.map((e, k) => (
          <span key={e.attendance.id} title={`${e.event.name}, ${day(e.event.startDate)}`}
            className={`size-3 rounded-full ${e.event.type === "festival" ? "bg-ice" : "bg-[#f0f5f4]/45"}`} style={{ animation: "stats-grow .4s ease-out both", animationDelay: `${300 + k * 25}ms` }} />
        ))}
      </div>
      <span className="mt-2 text-[11px]" style={{ color: LOOKS.blue.soft }}>Each dot is a show; <span className="text-ice">bright ones are festivals</span>.</span>
    </section>
  );
}

function Tally({ count }: { count: number }) {
  const groups = Array.from({ length: Math.ceil(Math.min(count, 20) / 5) }, (_, g) => Math.min(5, Math.min(count, 20) - g * 5));
  return (
    <svg aria-hidden="true" viewBox={`0 0 ${groups.length * 46} 40`} className="mt-4 h-10 self-start">
      {groups.map((c, g) => (
        <g key={g} transform={`translate(${g * 46} 0)`}>
          {Array.from({ length: Math.min(c, 4) }, (_, k) => <line key={k} x1={4 + k * 9} y1="4" x2={4 + k * 9} y2="36" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />)}
          {c === 5 && <line x1="0" y1="30" x2="36" y2="10" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />}
        </g>
      ))}
    </svg>
  );
}

function RepeatRing({ f, i }: { f: Facts; i: number }) {
  if (!f.sightings) return null;
  const r = 52, c = 2 * Math.PI * r, share = f.repeatRate;
  const gap = share > 0 && share < 1 ? 4 : 0;
  return (
    <section aria-labelledby="repeat-title" className={`${card} flex flex-col bg-panel`} style={rise(i)}>
      <Kicker className="text-ice">Artist repeat rate</Kicker>
      <div className="relative my-4 grid place-items-center">
        <svg viewBox="0 0 130 130" className="size-[130px] -rotate-90" aria-hidden="true">
          <circle cx="65" cy="65" r={r} fill="none" stroke={RAMP[0]} strokeWidth="12" strokeDasharray={`${Math.max(0, c * (1 - share) - gap)} ${c}`} strokeDashoffset={-c * share - gap / 2} />
          {share > 0 && <circle cx="65" cy="65" r={r} fill="none" stroke="#b8eeef" strokeWidth="12" strokeLinecap="butt" strokeDasharray={`${Math.max(0, c * share - gap)} ${c}`} style={{ animation: "stats-grow .9s ease-out both", transformOrigin: "65px 65px" }} />}
        </svg>
        <strong className={`${display} absolute text-[34px]`}>{Math.round(share * 100)}%</strong>
      </div>
      <h2 id="repeat-title" className="text-[13px] leading-snug text-muted">
        <span className="font-strong font-bold text-ink">{n(f.returnSightings)} of {plural(f.sightings, "set")}</span> were artists you’d already seen. The rest were first times.
      </h2>
    </section>
  );
}

function MonthDial({ f, scope, i }: { f: Facts; scope: Scope; i: number }) {
  const { box, bind, node } = useTip();
  const max = Math.max(1, ...f.monthCounts);
  const C = 80;
  const wedge = (m: number, v: number) => {
    const r = 18 + (v / max) * 56;
    const a0 = -Math.PI / 2 + (m * 2 * Math.PI) / 12 + 0.035, a1 = a0 + (2 * Math.PI) / 12 - 0.07;
    return `M${C} ${C} L${C + Math.cos(a0) * r} ${C + Math.sin(a0) * r} A${r} ${r} 0 0 1 ${C + Math.cos(a1) * r} ${C + Math.sin(a1) * r} Z`;
  };
  const best = f.busiestMonth!;
  return (
    <section aria-labelledby="month-title" className={`${card} bg-panel`} style={rise(i)}>
      <Kicker className="text-ice">Most active month</Kicker>
      <h2 id="month-title" className={`${display} mt-2 text-[30px] leading-none`}>{MONTHS_LONG[best.month]}</h2>
      <p className="mt-1 text-[12px] text-muted">{plural(best.count, "show")}{scope === "all" ? ", across all years" : ""}</p>
      <div ref={box} className="relative mx-auto mt-3 w-fit">
        <svg viewBox="0 0 160 160" className="size-[150px]" role="group" aria-label="Shows by month">
          <circle cx={C} cy={C} r="74" fill="none" stroke="#f0f5f4" strokeOpacity=".08" />
          {f.monthCounts.map((v, m) => (
            <path key={m} d={wedge(m, v)} fill={m === best.month ? "#b8eeef" : v ? RAMP[1] : EMPTY_CELL} className="outline-none focus-visible:stroke-ink"
              style={{ animation: "stats-grow .8s cubic-bezier(.2,.7,.2,1) both", animationDelay: `${200 + m * 40}ms`, transformOrigin: `${C}px ${C}px` }}
              {...bind(`${MONTHS_LONG[m]}: ${plural(v, "show")}`, true)} />
          ))}
          {["J", "A", "J", "O"].map((l, k) => {
            const a = -Math.PI / 2 + (k * 3 * 2 * Math.PI) / 12 + Math.PI / 12;
            return <text key={k} x={C + Math.cos(a) * 66} y={C + Math.sin(a) * 66} textAnchor="middle" dominantBaseline="middle" className="pointer-events-none fill-muted text-[9px]">{l}</text>;
          })}
        </svg>
        {node}
      </div>
      {scope === "all" && f.busiestYear && <p className="mt-2 text-[12px] text-muted">Busiest year: <b className="font-strong text-ink">{f.busiestYear.year}</b>, {plural(f.busiestYear.shows, "show")}</p>}
      <SrTable caption="Shows by month" rows={f.monthCounts.map((v, m) => [MONTHS_LONG[m], v])} />
    </section>
  );
}

function CityMap({ f, i }: { f: Facts; i: number }) {
  const { box, bind, node } = useTip();
  const pts = f.cities.filter((c) => c.lat || c.lng);
  const lngs = pts.map((c) => c.lng), lats = pts.map((c) => c.lat);
  const pad = 14;
  let x0 = Math.min(...lngs) - pad, x1 = Math.max(...lngs) + pad, y0 = Math.min(...lats) - pad, y1 = Math.max(...lats) + pad;
  // Keep a sensible aspect so one city doesn't fill the frame
  const W = 600, H = 260;
  const span = Math.max((x1 - x0) / W, (y1 - y0) / H);
  const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
  x0 = cx - (span * W) / 2; x1 = cx + (span * W) / 2; y0 = cy - (span * H) / 2; y1 = cy + (span * H) / 2;
  const px = (lng: number) => ((lng - x0) / (x1 - x0)) * W, py = (lat: number) => ((y1 - lat) / (y1 - y0)) * H;
  const max = Math.max(...pts.map((c) => c.count));
  const step = span * W > 120 ? 30 : 10;
  return (
    <section aria-labelledby="map-title" className={`${card} bg-panel sm:col-span-2`} style={rise(i)}>
      <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-2">
        <div>
          <Kicker className="text-ice">Cities and countries</Kicker>
          <h2 id="map-title" className={`${display} mt-1 text-[30px] leading-none`}>{plural(f.cities.length, "city", "cities")} · {plural(f.countries.length, "country", "countries")}</h2>
        </div>
        <span className="text-[12px] text-muted">{f.countries.slice(0, 4).map((c) => c.name).join(" · ")}</span>
      </div>
      <div ref={box} className="relative mt-4">
        <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="group" aria-label="Map of the cities you’ve seen shows in">
          {Array.from({ length: 40 }, (_, k) => Math.ceil(x0 / step) * step + k * step).filter((v) => v < x1).map((v) => <line key={`x${v}`} x1={px(v)} x2={px(v)} y1="0" y2={H} stroke="#f0f5f4" strokeOpacity=".06" />)}
          {Array.from({ length: 40 }, (_, k) => Math.ceil(y0 / step) * step + k * step).filter((v) => v < y1).map((v) => <line key={`y${v}`} y1={py(v)} y2={py(v)} x1="0" x2={W} stroke="#f0f5f4" strokeOpacity=".06" />)}
          {pts.map((c, k) => {
            const r = 4 + Math.sqrt(c.count / max) * 12;
            return (
              <g key={c.city + c.code}>
                <circle cx={px(c.lng)} cy={py(c.lat)} r={r} fill="#b8eeef" fillOpacity=".22" stroke="#b8eeef" strokeWidth="1.5" className="outline-none focus-visible:stroke-ink"
                  style={{ animation: "stats-grow .7s ease-out both", animationDelay: `${300 + k * 60}ms`, transformOrigin: `${px(c.lng)}px ${py(c.lat)}px` }} {...bind(`${c.city}, ${c.country}: ${plural(c.count, "show")}`, true)} />
                <circle cx={px(c.lng)} cy={py(c.lat)} r="2.5" fill="#b8eeef" pointerEvents="none" />
                {k < 3 && <text x={px(c.lng) + r + 5} y={py(c.lat)} dominantBaseline="middle" pointerEvents="none" className="fill-ink font-strong text-[17px] font-bold">{c.city}</text>}
              </g>
            );
          })}
        </svg>
        {node}
      </div>
      <ul className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-[12px] text-muted">
        {f.cities.slice(0, 8).map((c) => <li key={c.city + c.code}>{c.city} <b className="font-strong text-ink">{c.count}</b></li>)}
      </ul>
    </section>
  );
}

function Gap({ f, u, i }: { f: Facts; u: string; i: number }) {
  const g = f.longestGap!;
  const end = (e: Entry, align: string) => (
    <Link href={`/${u}/entry/${e.attendance.id}`} className={`min-w-0 hover:underline ${align}`}>
      <span className="block font-strong text-[13px] font-bold">{e.artists[0]?.name ?? e.event.name}</span>
      <span className="block text-[11px] text-muted">{day(e.event.endDate ?? e.event.startDate)}</span>
    </Link>
  );
  return (
    <section aria-labelledby="gap-title" className={`${card} bg-panel sm:col-span-2`} style={rise(i)}>
      <Kicker className="text-ice">Longest gap between shows</Kicker>
      <h2 id="gap-title" className={`${display} mt-1 text-[44px] leading-none`}>{plural(g.days, "day")}</h2>
      <p className="mt-1 text-[12px] text-muted">{g.days >= 60 ? `About ${Math.round(g.days / 30.4)} months` : `About ${Math.round(g.days / 7)} weeks`} without live music.</p>
      <div aria-hidden="true" className="relative mt-6 mb-3 h-3">
        <span className="absolute inset-x-0 top-1/2 h-0.5 -translate-y-1/2 origin-left rounded-full bg-[repeating-linear-gradient(90deg,#b8eeef_0_6px,transparent_6px_12px)] opacity-60" style={{ animation: "stats-progress 1.2s ease-out both", animationDelay: "300ms" }} />
        <span className="absolute top-0 left-0 size-3 rounded-full bg-ice" />
        <span className="absolute top-0 right-0 size-3 rounded-full bg-ice" />
      </div>
      <div className="flex justify-between gap-4">{end(g.from, "text-left")}{end(g.to, "text-right")}</div>
      <GapTimeline f={f} />
    </section>
  );
}

/** Every show as a tick across the period, with the longest gap marked. */
function GapTimeline({ f }: { f: Facts }) {
  const g = f.longestGap!;
  const t = (iso: string) => toDate(iso).getTime();
  const lo = f.scope === "all" ? t(f.entries[0].event.startDate) : t(`${f.scope}-01-01`);
  const hi = f.scope === "all" ? t(f.entries[f.entries.length - 1].event.endDate ?? f.entries[f.entries.length - 1].event.startDate) : t(`${f.scope}-12-31`);
  const x = (iso: string) => `${((t(iso) - lo) / Math.max(1, hi - lo)) * 100}%`;
  const a = g.from.event.endDate ?? g.from.event.startDate;
  const ticks = f.scope === "all" ? f.years.map((y) => `${y.year}-01-01`).filter((d) => t(d) > lo) : ["-04-01", "-07-01", "-10-01"].map((d) => `${f.scope}${d}`);
  return (
    <div className="mt-6" aria-hidden="true">
      <div className="relative h-10 rounded-[6px] bg-[#1c2a3a]">
        <span className="absolute inset-y-0 rounded-[4px] bg-ice/15 ring-1 ring-ice/50" style={{ left: x(a), width: `calc(${x(g.to.event.startDate)} - ${x(a)})` }} />
        {f.entries.map((e, k) => (
          <span key={e.attendance.id} className={`absolute top-2 bottom-2 w-[3px] -translate-x-1/2 rounded-full ${e === g.from || e === g.to ? "bg-ice" : "bg-[#f0f5f4]/55"}`}
            style={{ left: x(e.event.startDate), animation: "stats-grow .4s ease-out both", animationDelay: `${200 + k * 20}ms` }} />
        ))}
      </div>
      <div className="relative mt-1.5 h-4 text-[10px] text-muted">
        {ticks.map((d) => <span key={d} className="absolute -translate-x-1/2" style={{ left: x(d) }}>{f.scope === "all" ? d.slice(0, 4) : format(toDate(d), { month: "short" })}</span>)}
      </div>
      <p className="mt-1 text-[11px] text-muted">Every show {f.scope === "all" ? "you’ve logged" : `in ${f.scope}`}; the box marks the gap.</p>
    </div>
  );
}

function NewArtists({ f, scope, i }: { f: Facts; scope: Scope; i: number }) {
  const { box, bind, node } = useTip();
  if (scope !== "all") {
    const fresh = f.newArtists.length, total = f.artists.length;
    return (
      <section aria-labelledby="new-title" className={`${card} sm:col-span-2`} style={{ ...lookStyle(LOOKS.lime), ...rise(i) }}>
        <Kicker>New to you in {scope}</Kicker>
        <h2 id="new-title" className={`${display} mt-2 text-[56px] leading-none`}>{fresh} <span className="text-[22px] tracking-[-.02em]">of {plural(total, "artist")}</span></h2>
        <div className="mt-5 flex h-3 gap-0.5 overflow-hidden rounded-full" aria-hidden="true">
          {fresh > 0 && <span className="h-full rounded-l-full bg-[#101924]" style={{ width: `${(fresh / Math.max(1, total)) * 100}%` }} />}
          {total - fresh > 0 && <span className="h-full flex-1 rounded-r-full bg-[#10192433]" />}
        </div>
        <p className="mt-3 text-[12px]" style={{ color: LOOKS.lime.soft }}>{f.newArtists.slice(0, 6).map((a) => a.name).join(", ")}{fresh > 6 ? ` and ${fresh - 6} more` : ""}</p>
      </section>
    );
  }
  const max = Math.max(1, ...f.years.map((y) => y.newArtists));
  return (
    <section aria-labelledby="new-title" className={`${card} bg-panel sm:col-span-2`} style={rise(i)}>
      <Kicker className="text-ice">New artists per year</Kicker>
      <h2 id="new-title" className="mt-1 text-[13px] text-muted">Artists you saw live for the first time</h2>
      <div ref={box} className="relative mt-5 flex h-[150px] items-end gap-3" role="group" aria-label="New artists per year">
        {f.years.map((y, k) => (
          <div key={y.year} className="flex h-full min-w-0 flex-1 flex-col items-center justify-end">
            <span className="mb-1 font-strong text-[12px] font-bold tabular-nums">{y.newArtists}</span>
            <span className="w-full max-w-[44px] origin-bottom rounded-t-[4px] bg-ice outline-none focus-visible:ring-2 focus-visible:ring-ink" style={{ height: `${(y.newArtists / max) * 100}%`, minHeight: y.newArtists ? 3 : 0, animation: "stats-bar .8s cubic-bezier(.2,.7,.2,1) both", animationDelay: `${200 + k * 80}ms` }}
              {...bind(`${y.year}: ${plural(y.newArtists, "new artist")}, ${plural(y.shows, "show")}`, true)} />
            <span className="mt-2 text-[11px] text-muted">{y.year}</span>
          </div>
        ))}
        {node}
      </div>
    </section>
  );
}

function Genres({ f, i }: { f: Facts; i: number }) {
  const { box, bind, node } = useTip();
  const top = f.genres.shares.slice(0, SERIES.length);
  const rest = f.genres.shares.slice(SERIES.length);
  const segs = [...top.map((g, k) => ({ label: g.genre, share: g.share, color: SERIES[k] })), ...(rest.length ? [{ label: `Other (${rest.length})`, share: rest.reduce((s, g) => s + g.share, 0), color: SERIES_OTHER }] : [])];
  const e = f.genres.evenness;
  return (
    <section aria-labelledby="genre-title" className={`${card} bg-panel sm:col-span-2`} style={rise(i)}>
      <Kicker className="text-ice">Genre diversity</Kicker>
      <h2 id="genre-title" className={`${display} mt-1 text-[30px] leading-none`}>{e >= 0.85 ? "Wide open" : e >= 0.65 ? "Mixed" : "Focused"}</h2>
      <p className="mt-1 text-[12px] text-muted">{plural(f.genres.shares.length, "genre")} across your sets, from the genre on each artist.</p>
      <div ref={box} className="relative mt-5 flex h-7 gap-0.5" role="group" aria-label="Share of sets by genre">
        {segs.map((s, k) => (
          <span key={s.label} className={`h-full outline-none focus-visible:ring-2 focus-visible:ring-ink ${k === 0 ? "rounded-l-[4px]" : ""} ${k === segs.length - 1 ? "rounded-r-[4px]" : ""}`}
            style={{ width: `${s.share * 100}%`, background: s.color, animation: "stats-progress .9s ease-out both", animationDelay: `${200 + k * 80}ms`, transformOrigin: "left" }}
            {...bind(`${s.label}: ${Math.round(s.share * 100)}%`, true)} />
        ))}
        {node}
      </div>
      <ul className="mt-3 flex flex-wrap gap-x-4 gap-y-1.5 text-[12px]">
        {segs.map((s) => <li key={s.label} className="flex items-center gap-1.5"><span aria-hidden="true" className="size-2.5 rounded-full" style={{ background: s.color }} />{s.label} <span className="text-muted">{Math.round(s.share * 100)}%</span></li>)}
      </ul>
    </section>
  );
}

/** Attendance over time: years × months for all time; a day-by-day calendar for one year. */
function Pattern({ f, scope, i }: { f: Facts; scope: Scope; i: number }) {
  const { box, bind, node } = useTip();
  const shade = (v: number, max: number) => (v ? RAMP[Math.min(RAMP.length - 1, Math.floor(((v - 1) / Math.max(1, max - 1)) * (RAMP.length - 1) + 0.0001))] : EMPTY_CELL);
  if (scope === "all") {
    const grid = f.years.map((y) => ({ year: y.year, months: Array.from({ length: 12 }, (_, m) => f.entries.filter((e) => e.event.startDate.startsWith(`${y.year}-${String(m + 1).padStart(2, "0")}`)).length) }));
    const max = Math.max(1, ...grid.flatMap((g) => g.months));
    return (
      <section aria-labelledby="pattern-title" className={`${card} bg-panel sm:col-span-2 lg:col-span-4`} style={rise(i)}>
        <Kicker className="text-ice">Attendance over time</Kicker>
        <h2 id="pattern-title" className="mt-1 text-[13px] text-muted">Shows per month, every year</h2>
        <div ref={box} className="relative mt-5 grid grid-cols-[40px_repeat(12,minmax(0,1fr))] gap-1 sm:gap-1.5">
          <span />
          {MONTHS_LONG.map((m) => <span key={m} className="text-center text-[10px] text-muted sm:text-[11px]">{m.slice(0, 3)}</span>)}
          {grid.map((g, r) => [
            <span key={g.year} className="self-center font-strong text-[11px] font-bold">{g.year}</span>,
            ...g.months.map((v, m) => (
              <span key={`${g.year}-${m}`} className="grid aspect-[2/1] place-items-center rounded-[4px] font-strong text-[10px] font-bold text-night sm:aspect-[3/1]"
                style={{ background: shade(v, max), animation: "stats-grow .5s ease-out both", animationDelay: `${150 + (r * 12 + m) * 12}ms` }}
                {...bind(`${MONTHS_LONG[m]} ${g.year}: ${plural(v, "show")}`)}>{v > 0 && v >= max * 0.6 ? v : ""}</span>
            )),
          ])}
          {node}
        </div>
        <Legend max={max} shade={shade} />
        <SrTable caption="Shows per month" rows={grid.flatMap((g) => g.months.map((v, m) => [`${MONTHS_LONG[m]} ${g.year}`, v] as [string, number]))} />
      </section>
    );
  }
  // One year: a row per month, a cell per day; festivals fill every day they ran
  const days = new Map<string, string[]>();
  for (const e of f.entries) {
    const start = toDate(e.event.startDate), end = toDate(e.event.endDate ?? e.event.startDate);
    for (let d = new Date(start); d <= end; d.setDate(d.getDate() + 1)) {
      if (d.getFullYear() !== scope) continue;
      const k = `${d.getMonth()}-${d.getDate()}`;
      days.set(k, [...(days.get(k) ?? []), e.artists[0]?.name ?? e.event.name]);
    }
  }
  return (
    <section aria-labelledby="pattern-title" className={`${card} bg-panel sm:col-span-2 lg:col-span-4`} style={rise(i)}>
      <Kicker className="text-ice">Your {scope}, day by day</Kicker>
      <h2 id="pattern-title" className="mt-1 text-[13px] text-muted">{plural(days.size, "day")} with live music</h2>
      <div ref={box} className="relative mt-5 grid grid-cols-[30px_repeat(31,minmax(0,1fr))] gap-[2px] sm:gap-[3px]">
        {MONTHS_LONG.map((m, mi) => {
          const len = new Date(scope as number, mi + 1, 0).getDate();
          return [
            <span key={m} className="self-center text-[10px] text-muted sm:text-[11px]">{m.slice(0, 3)}</span>,
            ...Array.from({ length: 31 }, (_, d) => {
              const hit = days.get(`${mi}-${d + 1}`);
              if (d >= len) return <span key={`${m}${d}`} />;
              return <span key={`${m}${d}`} className="aspect-square rounded-[2px] sm:rounded-[3px]" style={{ background: hit ? "#b8eeef" : EMPTY_CELL, animation: hit ? "stats-grow .5s ease-out both" : undefined, animationDelay: `${200 + mi * 40}ms` }}
                {...(hit ? bind(`${d + 1} ${m}: ${hit.join(", ")}`) : {})} />;
            }),
          ];
        })}
        {node}
      </div>
      <SrTable caption={`Days with shows in ${scope}`} rows={[...days.entries()].map(([k, v]) => { const [mi, d] = k.split("-").map(Number); return [`${d} ${MONTHS_LONG[mi]}`, v.join(", ")]; })} />
    </section>
  );
}

function Legend({ max, shade }: { max: number; shade: (v: number, max: number) => string }) {
  return (
    <div className="mt-4 flex items-center gap-2 text-[11px] text-muted" aria-hidden="true">
      <span>Fewer</span>
      {[0, ...RAMP.map((_, k) => Math.max(1, Math.round(1 + (k / (RAMP.length - 1)) * (max - 1))))].map((v, k) => <span key={k} className="h-2.5 w-5 rounded-[3px]" style={{ background: shade(v, max) }} />)}
      <span>More</span>
    </div>
  );
}

function Memories({ lib, f, u, i }: { lib: Library; f: Facts; u: string; i: number }) {
  const router = useRouter();
  const top = f.rated.slice(0, 4);
  const shows = top.map((e) => toShow(lib, e, u));
  const quoteEntry = top.find((e) => e.review?.favouriteMoment || e.review?.body);
  const quote = quoteEntry && (quoteEntry.review?.favouriteMoment || quoteEntry.review?.body || "");
  return (
    <section aria-labelledby="mem-title" className={`${card} bg-panel sm:col-span-2 lg:col-span-4`} style={rise(i)}>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <Kicker className="text-ice">Favourite memories</Kicker>
          <h2 id="mem-title" className="mt-1 font-heavy text-[22px] font-extrabold tracking-[-.02em]">Your highest-rated nights</h2>
        </div>
        {top[0]?.review?.rating && <span className="flex items-center gap-2 text-[12px] text-muted">Top rating <Stars rating={top[0].review.rating} /></span>}
      </div>
      {quote && (
        <blockquote className="mt-4 max-w-[720px] border-l-2 border-ice pl-4">
          <p className={`${display} text-[20px] leading-snug tracking-[-.02em] lg:text-[24px]`}>“{quote.length > 160 ? `${quote.slice(0, 157).trimEnd()}…` : quote}”</p>
          <footer className="mt-1 text-[12px] text-muted">{quoteEntry.artists[0]?.name ?? quoteEntry.event.name}, {day(quoteEntry.event.startDate)}</footer>
        </blockquote>
      )}
      <div className="mt-5 grid grid-cols-2 gap-x-2.5 gap-y-4 sm:grid-cols-4 sm:gap-x-[18px] lg:gap-x-6">
        {shows.map((s: Show, k) => <ShowCard key={s.id} show={s} variant="recent" index={k} open={(x) => router.push(x.href)} />)}
      </div>
    </section>
  );
}
