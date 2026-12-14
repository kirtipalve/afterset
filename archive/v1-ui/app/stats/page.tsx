"use client";

import { motion } from "framer-motion";
import { ArrowDownRight, ArrowUpRight, Minus, Sparkles } from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";
import { Area, AreaChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Artwork } from "@/components/Artwork";
import { GenreStripe, PersonalityCard } from "@/components/blocks";
import { CityMap, toPoints } from "@/components/CityMap";
import { typeColor } from "@/components/Ticket";
import { AnimatedNumber, Avatar, Btn, Chip, Empty, EstBadge, Kicker, Reveal, SectionTitle } from "@/components/ui";
import { flag } from "@/lib/geo";
import { computeStats, fmtRating, GENRE_COLORS, type Stats } from "@/lib/stats";
import { useStore } from "@/lib/store";
import { EVENT_TYPE_LABEL, type EventType, type Genre } from "@/lib/types";
import { cn, monthShort, MONTHS_LONG } from "@/lib/util";

const compact = (n: number) => (n >= 10000 ? `${Math.round(n / 1000)}k` : Math.round(n).toLocaleString());
const tooltipStyle = { background: "#F4F1EA", border: "none", borderRadius: 4, color: "#09090C", fontFamily: "var(--font-mono)", fontSize: 12 };

export default function StatsPage() {
  const { lib } = useStore();
  const all = useMemo(() => computeStats(lib), [lib]);
  const years = all.years.map((y) => y.year).reverse();
  const [scope, setScope] = useState<"all" | number>("all");
  const s = useMemo(() => (scope === "all" ? all : computeStats(lib, scope)), [lib, scope, all]);

  if (!all.totalEvents)
    return (
      <div className="mx-auto max-w-3xl px-4 py-16 sm:px-6">
        <Empty title="No numbers yet." body="Stats are calculated from your diary. Log a night to get started." action={<Btn href="/log">Log a night</Btn>} />
      </div>
    );

  return (
    <div className="overflow-x-hidden pb-20">
      <div className="mx-auto max-w-6xl px-4 pt-8 sm:px-6 sm:pt-12">
        <Kicker>Calculated from {all.totalEvents} logged nights · values marked <EstBadge className="mx-0.5" /> are estimates</Kicker>
        <h1 className="mt-2 font-display text-giant font-extrabold uppercase">
          By the <span className="font-serif font-normal normal-case italic text-lavender">numbers</span>
        </h1>
        <div className="no-scrollbar sticky top-14 z-30 -mx-4 mt-6 flex gap-2 overflow-x-auto bg-ink/85 px-4 py-3 backdrop-blur-xl sm:top-16 sm:-mx-6 sm:px-6">
          <Chip active={scope === "all"} onClick={() => setScope("all")}>
            All time
          </Chip>
          {years.map((y) => (
            <Chip key={y} active={scope === y} onClick={() => setScope(y)}>
              {y}
            </Chip>
          ))}
        </div>
      </div>

      {!s.totalEvents ? (
        <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
          <Empty title={`Nothing in ${scope}.`} body="Pick another year." />
        </div>
      ) : (
        <motion.div key={String(scope)} initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="mx-auto max-w-6xl space-y-24 px-4 pt-6 sm:px-6">
          <Hero s={s} />
          <TopArtists s={s} />
          <Months s={s} />
          <Timeline s={s} />
          <Genres s={s} />
          <Places s={s} />
          <People s={s} />
          {scope === "all" && <Evolution s={s} />}
          {scope === "all" && <YearOverYear s={s} />}
          <Extras s={s} />
          <Reveal>
            <PersonalityCard p={s.personality} />
          </Reveal>
          <div className="flex justify-center">
            <Btn href={`/wrapped${scope === "all" ? "?year=all" : `?year=${scope}`}`} variant="lime">
              <Sparkles size={16} /> Turn this into a Wrapped
            </Btn>
          </div>
        </motion.div>
      )}
    </div>
  );
}

function Hero({ s }: { s: Stats }) {
  const scopeLabel = s.scope === "all" ? "in total" : `in ${s.scope}`;
  return (
    <section className="relative">
      <div className="relative overflow-hidden rounded-[4px] bg-pink p-6 text-ink sm:p-10">
        <div className="absolute -right-20 -top-20 h-80 w-80 rounded-full bg-lime mix-blend-multiply blur-2xl" />
        <Kicker className="relative text-ink/60">Live music events attended {scopeLabel}</Kicker>
        <AnimatedNumber value={s.totalEvents} className="relative block font-display text-mega font-extrabold" />
        <p className="relative mt-2 max-w-md font-serif text-2xl italic">{s.totalEvents === 1 ? "night" : "nights"} where the music was louder than everything else.</p>
      </div>
      <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-5 sm:gap-3">
        {[
          { l: "Unique artists", v: s.uniqueArtists, c: "bg-lime text-ink" },
          { l: "Festivals", v: s.festivals, c: "bg-lavender text-ink" },
          { l: "Cities", v: s.cities.length, c: "bg-cobalt text-cream" },
          { l: "Countries", v: s.countries.length, c: "bg-cream text-ink" },
          { l: "Sets seen", v: s.setsSeen, c: "bg-ink-700 text-cream col-span-2 sm:col-span-1" },
        ].map((t) => (
          <div key={t.l} className={cn("rounded-[4px] p-4 sm:p-5", t.c)}>
            <Kicker className="text-current opacity-60">{t.l}</Kicker>
            <AnimatedNumber value={t.v} className="mt-3 block font-display text-6xl font-extrabold leading-none tracking-tighter" />
          </div>
        ))}
      </div>
      <p className="mt-3 text-xs text-ink-300">A festival counts once as an event, however many days it ran. “Sets seen” counts each artist you actually watched.</p>
    </section>
  );
}

function TopArtists({ s }: { s: Stats }) {
  const top = s.mostSeenArtist;
  if (!top) return null;
  const list = s.topArtists.slice(0, 8);
  const max = list[0]?.count ?? 1;
  return (
    <section className="grid gap-8 lg:grid-cols-2">
      <Link href={`/artists/${top.item.id}`} className="group relative block aspect-[4/5] overflow-hidden rounded-[4px]">
        <Artwork seed={top.item.hue * 7 + 3} hue={top.item.hue} src={top.item.imageUrl} alt={top.item.name} className="transition duration-700 group-hover:scale-105" />
        <div className="absolute inset-0 bg-gradient-to-t from-ink via-ink/30 to-transparent" />
        <div className="absolute inset-x-0 bottom-0 p-6">
          <Kicker className="text-cream/70">Most-seen artist</Kicker>
          <div className="mt-2 font-display text-[clamp(2.8rem,8vw,5.5rem)] font-extrabold uppercase leading-[0.85]">{top.item.name}</div>
          <div className="mt-3 font-serif text-2xl italic text-lime">{top.count} times. Not that anyone&apos;s counting.</div>
        </div>
      </Link>
      <div>
        <SectionTitle kicker="Most seen" title="Heavy rotation." />
        <ol className="space-y-2">
          {list.map((a, i) => (
            <li key={a.item.id}>
              <Link href={`/artists/${a.item.id}`} className="group flex items-center gap-3" title={`${a.item.name}: ${a.count}`}>
                <span className="w-7 shrink-0 font-mono text-xs text-ink-300">{String(i + 1).padStart(2, "0")}</span>
                <div className="relative h-11 flex-1 overflow-hidden rounded-[3px] bg-ink-800">
                  <motion.div initial={{ width: 0 }} whileInView={{ width: `${(a.count / max) * 100}%` }} viewport={{ once: true }} transition={{ duration: 0.9, delay: i * 0.05, ease: [0.16, 1, 0.3, 1] }} className="absolute inset-y-0 left-0 rounded-[3px]" style={{ background: GENRE_COLORS[a.item.genre] }} />
                  <span className="absolute inset-y-0 left-3 flex items-center font-display text-lg font-extrabold text-ink mix-blend-normal">
                    <span className="rounded-sm bg-cream/90 px-1.5">{a.item.name}</span>
                  </span>
                </div>
                <span className="w-8 shrink-0 text-right font-display text-2xl font-extrabold">{a.count}</span>
              </Link>
            </li>
          ))}
        </ol>
        <p className="mt-3 text-xs text-ink-300">Bar colour shows the artist&apos;s genre.</p>
        {s.favouriteVenue && (
          <div className="mt-8 rounded-[4px] border border-ink-500 p-5">
            <Kicker>Favourite venue</Kicker>
            <div className="mt-2 font-display text-3xl font-extrabold leading-none sm:text-4xl">{s.favouriteVenue.item.name}</div>
            <div className="mt-2 font-mono text-xs uppercase tracking-widest text-ink-300">
              {s.favouriteVenue.item.city} {flag(s.favouriteVenue.item.countryCode)} · {s.favouriteVenue.count} visits · {fmtRating(s.favouriteVenue.avgRating)}★ avg
            </div>
            <p className="mt-2 text-xs text-ink-300">Most visits, ties broken by your average rating.</p>
          </div>
        )}
      </div>
    </section>
  );
}

function Months({ s }: { s: Stats }) {
  const max = Math.max(1, ...s.monthCounts);
  const b = s.busiestMonth!;
  return (
    <section>
      <SectionTitle
        kicker="Busiest month"
        title={
          <>
            {MONTHS_LONG[b.month]} was your <span className="text-pink">loudest</span> month.
          </>
        }
      />
      <div className="flex h-64 items-end gap-1 sm:h-80 sm:gap-2">
        {s.monthCounts.map((c, i) => (
          <div key={i} className="group relative flex h-full flex-1 flex-col justify-end" title={`${MONTHS_LONG[i]}: ${c} ${c === 1 ? "night" : "nights"}`}>
            <span className="mb-1 text-center font-display text-sm font-extrabold opacity-0 transition group-hover:opacity-100 sm:text-lg" style={{ opacity: i === b.month ? 1 : undefined }}>
              {c}
            </span>
            <motion.div
              initial={{ height: 0 }}
              whileInView={{ height: `${Math.max(2, (c / max) * 100)}%` }}
              viewport={{ once: true }}
              transition={{ duration: 0.8, delay: i * 0.04, ease: [0.16, 1, 0.3, 1] }}
              className={cn("w-full rounded-t-[4px]", i === b.month ? "bg-pink" : c ? "bg-cream/80 group-hover:bg-lime" : "bg-ink-600")}
            />
            <span className={cn("mt-2 text-center font-mono text-[10px] uppercase", i === b.month ? "text-pink" : "text-ink-300")}>{monthShort(i).slice(0, 1)}<span className="hidden sm:inline">{monthShort(i).slice(1)}</span></span>
          </div>
        ))}
      </div>
    </section>
  );
}

function Timeline({ s }: { s: Stats }) {
  // All-time views group by quarter so the line isn't just spikes; a single year shows months
  const data =
    s.scope === "all"
      ? Object.values(
          s.timeline.reduce<Record<string, { label: string; nights: number }>>((acc, t) => {
            const k = `Q${Math.floor(t.month / 3) + 1} ${t.year}`;
            acc[k] ??= { label: `Q${Math.floor(t.month / 3) + 1} '${String(t.year).slice(2)}`, nights: 0 };
            acc[k].nights += t.count;
            return acc;
          }, {}),
        )
      : s.timeline.map((t) => ({ label: monthShort(t.month), nights: t.count }));
  return (
    <section>
      <SectionTitle kicker="Attendance timeline" title="The rhythm of it." />
      <div className="h-56 w-full sm:h-72">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={data} margin={{ top: 10, right: 0, left: 0, bottom: 0 }}>
            <defs>
              <linearGradient id="tl" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0" stopColor="#D4FF3A" stopOpacity={0.7} />
                <stop offset="1" stopColor="#D4FF3A" stopOpacity={0} />
              </linearGradient>
            </defs>
            <XAxis dataKey="label" tick={{ fill: "#8A8A99", fontSize: 10, fontFamily: "var(--font-mono)" }} axisLine={false} tickLine={false} interval="preserveStartEnd" minTickGap={30} />
            <YAxis allowDecimals={false} width={24} tick={{ fill: "#8A8A99", fontSize: 10 }} axisLine={false} tickLine={false} />
            <Tooltip contentStyle={tooltipStyle} cursor={{ stroke: "#F4F1EA", strokeOpacity: 0.3 }} formatter={(v) => [`${v} nights`, ""]} separator="" />
            <Area type="monotone" dataKey="nights" stroke="#D4FF3A" strokeWidth={2} fill="url(#tl)" />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </section>
  );
}

function Genres({ s }: { s: Stats }) {
  const top = s.genres[0];
  return (
    <section>
      <SectionTitle kicker="Genre distribution · weighted by sets seen" title={<>Mostly <span style={{ color: GENRE_COLORS[top.genre] }}>{top.genre}</span>, {Math.round(top.share * 100)}% of the time.</>} />
      <GenreStripe genres={s.genres} big />
      <div className="mt-8">
        <Kicker className="mb-3">Event types</Kicker>
        <div className="flex flex-wrap items-end gap-2">
          {(Object.keys(s.typeCounts) as EventType[])
            .filter((t) => s.typeCounts[t])
            .sort((a, b) => s.typeCounts[b] - s.typeCounts[a])
            .map((t) => (
              <div key={t} className="rounded-full px-4 py-2 font-display font-extrabold text-ink" style={{ background: typeColor(t), fontSize: 14 + s.typeCounts[t] * 1.6 }}>
                {s.typeCounts[t]} {EVENT_TYPE_LABEL[t].toLowerCase()}
                {s.typeCounts[t] > 1 ? "s" : ""}
              </div>
            ))}
        </div>
      </div>
    </section>
  );
}

function Places({ s }: { s: Stats }) {
  const points = useMemo(() => toPoints(s.cities), [s.cities]);
  return (
    <section>
      <SectionTitle kicker={`${s.cities.length} cities · ${s.countries.length} countries`} title="Passport stamps." />
      <div className="grid min-w-0 gap-4 lg:grid-cols-[1.6fr_1fr]">
        <CityMap points={points} className="aspect-[4/3] rounded-[4px]" />
        <div className="min-w-0 space-y-1">
          {s.countries.map((c, i) => (
            <div key={c.item.code} className="flex items-center gap-3 border-b border-ink-600 py-2.5">
              <span className="text-3xl">{flag(c.item.code)}</span>
              <div className="min-w-0 flex-1">
                <div className="font-display text-xl font-extrabold leading-none">{c.item.name}</div>
                <div className="mt-1 truncate text-xs text-ink-300">
                  {s.cities
                    .filter((x) => x.countryCode === c.item.code)
                    .map((x) => x.city)
                    .join(" · ")}
                </div>
              </div>
              <span className={cn("font-display text-3xl font-extrabold", i === 0 && "text-lime")}>{c.count}</span>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

function People({ s }: { s: Stats }) {
  const top = s.topCompanion;
  return (
    <section>
      <SectionTitle kicker="Most frequent concert companion" title="Your ride or die." />
      {top ? (
        <div className="grid gap-6 md:grid-cols-[auto_1fr] md:items-center">
          <div className="relative w-fit">
            <Avatar name={top.item.name} hue={top.item.hue} size={180} className="ring-4 ring-lime" />
            <span className="absolute -bottom-2 -right-2 rotate-6 rounded-full bg-lime px-4 py-2 font-display text-2xl font-extrabold text-ink">×{top.count}</span>
          </div>
          <div>
            <div className="font-display text-5xl font-extrabold leading-none sm:text-7xl">{top.item.name}</div>
            <p className="mt-3 font-serif text-2xl italic text-cream/80">
              By your side for {top.count} of {s.totalEvents} nights. That&apos;s {Math.round((top.count / s.totalEvents) * 100)}%. Buy them a drink.
            </p>
            <div className="mt-5 flex flex-wrap gap-2">
              {s.companions.slice(1).map((c) => (
                <span key={c.item.id} className="inline-flex items-center gap-2 rounded-full border border-ink-500 py-1 pl-1 pr-3 text-sm">
                  <Avatar name={c.item.name} hue={c.item.hue} size={24} /> {c.item.name.split(" ")[0]} <span className="font-mono text-ink-300">{c.count}</span>
                </span>
              ))}
              {s.soloNights > 0 && <span className="rounded-full border border-dashed border-ink-500 px-3 py-1 text-sm">Solo · {s.soloNights}</span>}
            </div>
          </div>
        </div>
      ) : (
        <p className="text-ink-300">All solo so far. Main character energy.</p>
      )}
    </section>
  );
}

function Evolution({ s }: { s: Stats }) {
  const order = (Object.keys(GENRE_COLORS) as Genre[]).filter((g) => s.tasteEvolution.some((r) => (r[g] ?? 0) > 0));
  const first = s.years[0];
  const last = s.years[s.years.length - 1];
  return (
    <section>
      <SectionTitle
        kicker="Musical taste evolution · share of sets seen per year"
        title={
          first?.topGenre && last?.topGenre && first.topGenre !== last.topGenre ? (
            <>
              From <span style={{ color: GENRE_COLORS[first.topGenre] }}>{first.topGenre}</span> to <span style={{ color: GENRE_COLORS[last.topGenre] }}>{last.topGenre}</span>.
            </>
          ) : (
            "How your taste moved."
          )
        }
      />
      <div className="h-72 w-full sm:h-96">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={s.tasteEvolution} margin={{ top: 0, right: 0, left: 0, bottom: 0 }} stackOffset="expand">
            <XAxis dataKey="year" tick={{ fill: "#8A8A99", fontSize: 12, fontFamily: "var(--font-mono)" }} axisLine={false} tickLine={false} />
            <YAxis hide />
            <Tooltip contentStyle={tooltipStyle} formatter={(v, n) => [`${v}%`, n]} itemSorter={(i) => -(i.value as number)} />
            {order.map((g) => (
              <Area key={g} type="monotone" dataKey={g} stackId="1" stroke="#09090C" strokeWidth={2} fill={GENRE_COLORS[g]} fillOpacity={1} />
            ))}
          </AreaChart>
        </ResponsiveContainer>
      </div>
      <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1">
        {order.map((g) => (
          <span key={g} className="inline-flex items-center gap-1.5 text-xs text-cream/80">
            <span className="h-2.5 w-2.5 rounded-full" style={{ background: GENRE_COLORS[g] }} /> {g}
          </span>
        ))}
      </div>
    </section>
  );
}

function YearOverYear({ s }: { s: Stats }) {
  const ys = s.years;
  const [a, b] = [ys[ys.length - 2], ys[ys.length - 1]];
  const metrics: { k: keyof (typeof ys)[number]; l: string }[] = [
    { k: "events", l: "Nights" },
    { k: "artists", l: "Artists" },
    { k: "festivals", l: "Festivals" },
    { k: "cities", l: "Cities" },
  ];
  const max = Math.max(...ys.map((y) => y.events));
  return (
    <section>
      <SectionTitle kicker="Year over year" title={a ? <>{b.year} vs {a.year}.</> : "One year in."} />
      {a && (
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 sm:gap-3">
          {metrics.map((m) => {
            const va = a[m.k] as number;
            const vb = b[m.k] as number;
            const d = vb - va;
            const Icon = d > 0 ? ArrowUpRight : d < 0 ? ArrowDownRight : Minus;
            return (
              <div key={m.l} className="rounded-[4px] border border-ink-500 p-4">
                <Kicker>{m.l}</Kicker>
                <div className="mt-3 flex items-end gap-2">
                  <span className="font-display text-6xl font-extrabold leading-none tracking-tighter">{vb}</span>
                  <span className="pb-1 font-mono text-sm text-ink-300">vs {va}</span>
                </div>
                <div className={cn("mt-2 inline-flex items-center gap-1 font-mono text-xs", d > 0 ? "text-lime" : d < 0 ? "text-pink" : "text-ink-300")}>
                  <Icon size={14} /> {d > 0 ? "+" : ""}
                  {d}
                </div>
              </div>
            );
          })}
        </div>
      )}
      <div className="mt-8 space-y-2">
        {ys.map((y) => (
          <div key={y.year} className="flex items-center gap-3" title={`${y.year}: ${y.events} nights, ${y.artists} artists, ${y.cities} cities`}>
            <span className="w-12 font-mono text-sm text-ink-300">{y.year}</span>
            <div className="relative h-9 flex-1">
              <motion.div initial={{ width: 0 }} whileInView={{ width: `${(y.events / max) * 100}%` }} viewport={{ once: true }} transition={{ duration: 0.9, ease: [0.16, 1, 0.3, 1] }} className="flex h-full items-center rounded-[3px] bg-lavender px-3">
                <span className="font-display font-extrabold text-ink">{y.events}</span>
              </motion.div>
            </div>
            <span className="hidden w-40 text-right text-xs text-ink-300 sm:block">
              {y.topGenre} · {fmtRating(y.avgRating)}★
            </span>
          </div>
        ))}
      </div>
    </section>
  );
}

function Extras({ s }: { s: Stats }) {
  return (
    <section>
      <SectionTitle kicker="Odds and ends" title="Fun facts." />
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 sm:gap-3">
        <Fact v={s.lateNights} l="Late nights" sub="Main act on after 10pm" c="bg-cobalt text-cream" />
        <Fact v={s.fiveStarNights} l="Five-star nights" sub="Perfect scores" c="bg-lime text-ink" />
        <Fact v={s.est.hoursOfMusic} l="Hours of music" sub="Based on typical set lengths" c="bg-ink-700" est />
        <Fact v={s.est.kmTravelled} l="Km travelled" sub="Round trips from your home city" c="bg-ink-700" est />
      </div>
      {s.scope !== "all" && s.firstTimers.length > 0 && (
        <div className="mt-6">
          <Kicker className="mb-2">First time seeing · {s.firstTimers.length}</Kicker>
          <p className="font-display text-2xl font-extrabold leading-tight text-cream/90">{s.firstTimers.map((a) => a.name).join(" / ")}</p>
        </div>
      )}
    </section>
  );
}

function Fact({ v, l, sub, c, est }: { v: number; l: string; sub: string; c: string; est?: boolean }) {
  return (
    <div className={cn("flex min-h-40 flex-col justify-between rounded-[4px] p-4", c)}>
      <div className="flex items-center justify-between">
        <Kicker className="text-current opacity-70">{l}</Kicker>
        {est && <EstBadge />}
      </div>
      <div>
        <AnimatedNumber value={v} format={compact} className="block font-display text-5xl font-extrabold leading-none tracking-tighter" />
        <div className="mt-1 text-xs opacity-70">{sub}</div>
      </div>
    </div>
  );
}
