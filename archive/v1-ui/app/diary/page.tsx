"use client";

import { motion } from "framer-motion";
import { LayoutGrid, Search, Ticket, X } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useMemo, useState } from "react";
import { PosterCard, TicketCard } from "@/components/Ticket";
import { Btn, Chip, Empty, Kicker } from "@/components/ui";
import { flag } from "@/lib/geo";
import { entryGenres, getCollection, getEntries, getPlanned } from "@/lib/selectors";
import { useStore } from "@/lib/store";
import { EVENT_TYPE_LABEL, type EventType, type Genre } from "@/lib/types";
import { cn, yearOf } from "@/lib/util";

export default function DiaryPage() {
  return (
    <Suspense>
      <Diary />
    </Suspense>
  );
}

function Diary() {
  const { lib } = useStore();
  const params = useSearchParams();
  const router = useRouter();
  const entries = getEntries(lib);
  const planned = getPlanned(lib);
  const collection = useMemo(() => getCollection(lib), [lib]);

  const [tab, setTab] = useState<"past" | "upcoming">(params.get("tab") === "upcoming" ? "upcoming" : "past");
  const [view, setView] = useState<"tickets" | "posters">("tickets");
  const [q, setQ] = useState("");
  const [year, setYear] = useState<number | null>(params.get("year") ? Number(params.get("year")) : null);
  const [type, setType] = useState<EventType | null>((params.get("type") as EventType) || null);
  const [genre, setGenre] = useState<Genre | "">((params.get("genre") as Genre) || "");
  const [artist, setArtist] = useState(params.get("artist") ?? "");
  const [place, setPlace] = useState(params.get("place") ?? "");

  // Keep filters in the URL so a filtered diary can be shared or bookmarked
  useEffect(() => {
    const sp = new URLSearchParams();
    if (tab === "upcoming") sp.set("tab", "upcoming");
    if (year) sp.set("year", String(year));
    if (type) sp.set("type", type);
    if (genre) sp.set("genre", genre);
    if (artist) sp.set("artist", artist);
    if (place) sp.set("place", place);
    const s = sp.toString();
    router.replace(s ? `/diary?${s}` : "/diary", { scroll: false });
  }, [tab, year, type, genre, artist, place, router]);

  const years = [...new Set(entries.map((e) => yearOf(e.event.startDate)))].sort((a, b) => b - a);
  const genres = [...new Set(entries.flatMap(entryGenres))].sort();
  const countries = [...new Map(entries.map((e) => [e.venue.countryCode, e.venue.country])).entries()].sort((a, b) => a[1].localeCompare(b[1]));
  const cities = [...new Set(entries.map((e) => `${e.venue.city}|${e.venue.countryCode}`))].sort();

  const source = tab === "past" ? entries : planned;
  const filtered = source.filter((e) => {
    if (year && yearOf(e.event.startDate) !== year) return false;
    if (type && e.event.type !== type) return false;
    if (genre && !entryGenres(e).includes(genre)) return false;
    if (artist && !e.lineup.some((a) => a.id === artist)) return false;
    if (place) {
      const [kind, val] = place.split(":");
      if (kind === "country" && e.venue.countryCode !== val) return false;
      if (kind === "city" && `${e.venue.city}|${e.venue.countryCode}` !== val) return false;
    }
    if (q) {
      const s = q.toLowerCase();
      const hay = [e.event.name, e.event.tour, e.venue.name, e.venue.city, e.review?.body, e.review?.favouriteMoment, e.review?.favouriteSong, ...e.lineup.map((a) => a.name), ...e.friends.map((f) => f.name)].join(" ").toLowerCase();
      if (!hay.includes(s)) return false;
    }
    return true;
  });

  const anyFilter = !!(year || type || genre || artist || place || q);
  const clear = () => {
    setYear(null);
    setType(null);
    setGenre("");
    setArtist("");
    setPlace("");
    setQ("");
  };

  const byYear = useMemo(() => {
    const m = new Map<number, typeof filtered>();
    for (const e of filtered) {
      const y = yearOf(e.event.startDate);
      m.set(y, [...(m.get(y) ?? []), e]);
    }
    return [...m.entries()];
  }, [filtered]);

  const selectCls = "h-10 w-full min-w-0 appearance-none truncate border border-ink-500 bg-ink-800 px-3 text-sm text-cream outline-none transition focus:border-lime sm:w-44";

  return (
    <div className="mx-auto max-w-6xl px-4 pb-20 pt-8 sm:px-6 sm:pt-12">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <Kicker>{entries.length} nights · {planned.length} on the horizon</Kicker>
          <h1 className="mt-2 font-display text-giant font-extrabold uppercase">
            The <span className="font-serif font-normal normal-case italic text-lime">diary</span>
          </h1>
        </div>
        <Btn href="/log">+ Log a night</Btn>
      </div>

      {/* Tabs + view toggle */}
      <div className="mt-8 flex items-center justify-between gap-3 border-b border-ink-600">
        <div className="flex">
          {(["past", "upcoming"] as const).map((t) => (
            <button key={t} onClick={() => setTab(t)} className={cn("relative whitespace-nowrap px-1 pb-3 pr-5 font-display text-base font-extrabold uppercase transition sm:pr-6 sm:text-lg", tab === t ? "text-cream" : "text-ink-400 hover:text-cream/70")}>
              {t === "past" ? "Been there" : "Coming up"}
              <span className="ml-1.5 font-mono text-xs text-ink-300">{t === "past" ? entries.length : planned.length}</span>
              {tab === t && <motion.span layoutId="diarytab" className="absolute bottom-0 left-0 right-6 h-[3px] bg-lime" />}
            </button>
          ))}
        </div>
        <div className="mb-2 flex rounded-full border border-ink-500 p-0.5">
          {([
            ["tickets", Ticket],
            ["posters", LayoutGrid],
          ] as const).map(([v, Icon]) => (
            <button key={v} onClick={() => setView(v)} aria-label={`${v} view`} aria-pressed={view === v} className={cn("rounded-full p-2 transition", view === v ? "bg-cream text-ink" : "text-cream/60 hover:text-cream")}>
              <Icon size={15} />
            </button>
          ))}
        </div>
      </div>

      {/* Filters */}
      <div className="sticky top-14 z-30 -mx-4 mt-4 space-y-3 bg-ink/85 px-4 py-3 backdrop-blur-xl sm:top-16 sm:-mx-6 sm:px-6">
        <div className="flex flex-col gap-2 sm:flex-row">
          <label className="relative flex h-10 min-w-0 flex-1 items-center border border-ink-500 bg-ink-800 focus-within:border-lime sm:max-w-xs">
            <Search size={15} className="ml-3 text-ink-300" />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search memories, songs, friends…" className="h-full w-full bg-transparent px-2 text-sm outline-none placeholder:text-ink-400" />
          </label>
          <div className="grid min-w-0 grid-cols-3 gap-2 sm:flex">
          <select value={genre} onChange={(e) => setGenre(e.target.value as Genre)} className={selectCls} aria-label="Genre">
            <option value="">All genres</option>
            {genres.map((g) => (
              <option key={g}>{g}</option>
            ))}
          </select>
          <select value={artist} onChange={(e) => setArtist(e.target.value)} className={selectCls} aria-label="Artist">
            <option value="">All artists</option>
            {collection
              .slice()
              .sort((a, b) => a.artist.name.localeCompare(b.artist.name))
              .map((c) => (
                <option key={c.artist.id} value={c.artist.id}>
                  {c.artist.name}
                </option>
              ))}
          </select>
          <select value={place} onChange={(e) => setPlace(e.target.value)} className={selectCls} aria-label="Location">
            <option value="">Everywhere</option>
            {countries.map(([code, name]) => (
              <optgroup key={code} label={`${flag(code)} ${name}`}>
                <option value={`country:${code}`}>All of {name}</option>
                {cities
                  .filter((c) => c.endsWith(`|${code}`))
                  .map((c) => (
                    <option key={c} value={`city:${c}`}>
                      {c.split("|")[0]}
                    </option>
                  ))}
              </optgroup>
            ))}
          </select>
          </div>
        </div>
        <div className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 sm:mx-0 sm:px-0">
          <Chip active={!year} onClick={() => setYear(null)}>
            All years
          </Chip>
          {years.map((y) => (
            <Chip key={y} active={year === y} onClick={() => setYear(year === y ? null : y)}>
              {y}
            </Chip>
          ))}
          <span className="mx-1 w-px shrink-0 bg-ink-500" />
          {(Object.keys(EVENT_TYPE_LABEL) as EventType[]).map((t) => (
            <Chip key={t} active={type === t} onClick={() => setType(type === t ? null : t)}>
              {EVENT_TYPE_LABEL[t]}
            </Chip>
          ))}
          {anyFilter && (
            <button onClick={clear} className="inline-flex shrink-0 items-center gap-1 px-2 font-mono text-xs uppercase tracking-widest text-pink">
              <X size={13} /> Clear
            </button>
          )}
        </div>
      </div>

      {/* Results */}
      <div className="mt-6">
        {anyFilter && (
          <p className="mb-4 font-mono text-xs uppercase tracking-widest text-ink-300">
            {filtered.length} of {source.length} match
          </p>
        )}
        {!filtered.length ? (
          <Empty
            title={tab === "upcoming" && !planned.length ? "Nothing on the calendar." : "No nights match."}
            body={tab === "upcoming" && !planned.length ? "Add tickets you've bought and Afterset will count down with you." : "Try loosening a filter or two."}
            action={tab === "upcoming" && !planned.length ? <Btn href="/log?status=planned">Add a plan</Btn> : <Btn variant="ghost" onClick={clear}>Clear filters</Btn>}
          />
        ) : (
          <>
            {byYear.map(([y, list]) => (
              <section key={y} className="mb-12">
                <div className="mb-4 flex items-baseline gap-4">
                  <h2 className="font-display text-7xl font-extrabold leading-none tracking-tighter text-outline [--stroke:rgba(244,241,234,.45)] sm:text-9xl">{y}</h2>
                  <span className="font-mono text-xs uppercase tracking-widest text-ink-300">{list.length} {list.length === 1 ? "night" : "nights"}</span>
                </div>
                {view === "tickets" ? (
                  <div className="grid gap-3 lg:grid-cols-2">
                    {list.map((e, i) => (
                      <TicketCard key={e.attendance.id} entry={e} index={i} />
                    ))}
                  </div>
                ) : (
                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
                    {list.map((e) => (
                      <PosterCard key={e.attendance.id} entry={e} />
                    ))}
                  </div>
                )}
              </section>
            ))}
          </>
        )}
      </div>
    </div>
  );
}
