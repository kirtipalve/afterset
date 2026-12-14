"use client";

import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useMemo, useState } from "react";
import { getEntries, getPlanned } from "@/lib/selectors";
import { EVENT_TYPE_LABEL, type EventType, type Library } from "@/lib/types";
import { toShow } from "./adapt";
import { LogShowDialog } from "./LogShow";
import { Dialog, Image, LogButton, ShowCard, dark, field, format, icon, isoDay, light, nameOf, orderDate, toolbar, type Show } from "./kit";

type DiaryView = "grid" | "timeline" | "calendar";
type DiaryTab = "All shows" | "Favourites" | "Lists" | "Want to see";
/** The export's filters (year, city, artist, venue, rating), plus the app's existing type, tag and sort. */
const FILTERS = ["year", "city", "artist", "venue", "rating", "type", "tag", "sort"] as const;
type FilterKey = (typeof FILTERS)[number];
type Filters = Record<FilterKey, string>;
const tabs: DiaryTab[] = ["All shows", "Favourites", "Lists", "Want to see"];
/** `?tab=` values, so other pages can link straight to a Diary section. */
const tabSlug: Record<DiaryTab, string> = { "All shows": "", Favourites: "favourites", Lists: "lists", "Want to see": "want-to-see" };
const views = ["grid", "timeline", "calendar"] as const;
const filterLabel = (key: FilterKey, value: string) =>
  key === "rating" ? `${value} stars` : key === "type" ? EVENT_TYPE_LABEL[value as EventType] ?? value : key === "sort" ? "Sorted by rating" : value;

function Calendar({ month, setMonth, shows, open }: { month: Date; setMonth: (date: Date) => void; shows: Show[]; open: (show: Show) => void }) {
  const start = (new Date(month.getFullYear(), month.getMonth(), 1).getDay() + 6) % 7;
  const count = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate();
  const monthLabel = format(month, { month: "long", year: "numeric" });
  return (
    <section aria-label="Diary calendar" className="mt-8 lg:mt-12">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-x-4">
        <div className="flex items-center gap-1">
          <button className={toolbar} aria-label="Previous month" onClick={() => setMonth(new Date(month.getFullYear(), month.getMonth() - 1, 1))}>‹</button>
          <h2 className="font-heavy text-[20px] font-extrabold lg:text-[23px]" aria-live="polite">{monthLabel}</h2>
          <button className={toolbar} aria-label="Next month" onClick={() => setMonth(new Date(month.getFullYear(), month.getMonth() + 1, 1))}>›</button>
        </div>
        <span className="font-strong text-[10px] font-bold tracking-[.6px] text-ice">ATTENDED ● &nbsp; GOING ◇</span>
      </div>
      <div className="grid grid-cols-7 gap-1">
        {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((day) => <span key={day} className="p-1 text-center font-strong text-[11px] font-bold text-muted sm:px-2 sm:text-left">{day}</span>)}
        {Array.from({ length: Math.ceil((count + start) / 7) * 7 }, (_, i) => {
          const day = new Date(month.getFullYear(), month.getMonth(), i - start + 1);
          const iso = isoDay(day);
          const entries = shows.filter((show) => show.date === iso);
          return <div key={iso} className={`min-h-14 min-w-0 rounded-[5px] sm:min-h-[75px] ${entries.length ? "bg-[#342a38]" : "bg-panel"} ${day.getMonth() !== month.getMonth() ? "text-muted" : ""}`}>
            <time dateTime={iso} className="block px-1 pt-1 font-strong text-xs font-bold sm:px-2 sm:pt-2">{day.getDate()}</time>
            {entries.map((show) => <button key={show.id} type="button" onClick={() => open(show)} aria-label={`${show.artist}, ${format(day, { day: "numeric", month: "long" })}, ${show.status}`}
              className="block min-h-11 w-full cursor-pointer break-words px-1 text-left font-strong text-[10px] font-bold text-ice hover:underline sm:px-2 sm:text-[12px]">{show.artist}</button>)}
          </div>;
        })}
      </div>
      {!shows.some((show) => show.date.startsWith(isoDay(month).slice(0, 7))) && <p className="mt-4 text-sm text-muted">No matching shows this month.</p>}
    </section>
  );
}

export default function Diary({ lib, owner, u }: { lib: Library; owner: boolean; u: string }) {
  const router = useRouter();
  const path = usePathname();
  const sp = useSearchParams();
  const shows = useMemo(() => [...getEntries(lib), ...getPlanned(lib)].map((e) => toShow(lib, e, u)).sort((a, b) => orderDate(b, a)), [lib, u]);
  const lists = useMemo(() => Object.fromEntries(lib.lists.map((l) => [l.title, l.items.map((x) => x.attendanceId)])), [lib.lists]);
  const viewParam = sp.get("view");
  const view: DiaryView = viewParam === "timeline" || viewParam === "calendar" ? viewParam : "grid";
  const filters = Object.fromEntries(FILTERS.map((k) => [k, sp.get(k) ?? ""])) as Filters;
  const tab: DiaryTab = tabs.find((t) => tabSlug[t] && tabSlug[t] === sp.get("tab")) ?? "All shows";
  const [query, setQuery] = useState("");
  const [filterOpen, setFilterOpen] = useState(false);
  const [list, setList] = useState("");
  const [month, setMonth] = useState(() => new Date(new Date().getFullYear(), new Date().getMonth(), 1));

  // View and filters live in the URL, so links such as ?tag=… from a show page keep working.
  const setParams = (patch: Partial<Record<FilterKey | "view" | "tab", string>>) => {
    const next = new URLSearchParams(sp.toString());
    for (const [k, v] of Object.entries(patch)) {
      if (v && !(k === "view" && v === "grid")) next.set(k, v);
      else next.delete(k);
    }
    router.replace(`${path}${next.size ? `?${next}` : ""}`, { scroll: false });
  };
  const setView = (v: DiaryView) => setParams({ view: v });
  const setFilters = (f: Partial<Filters>) => setParams(f);
  const clearFilters = () => setParams(Object.fromEntries(FILTERS.map((k) => [k, ""])));
  const open = (show: Show) => router.push(show.href);
  const [logging, setLogging] = useState(false);
  const log = () => setLogging(true);

  const activeFilters = FILTERS.filter((key) => filters[key]);
  const q = query.trim().toLowerCase();
  const visible = shows.filter((show) => {
    if (tab === "Favourites" && !show.favourite) return false;
    if (tab === "Want to see" && show.status !== "wishlist" && show.status !== "going") return false;
    if (tab === "Lists" && list && !lists[list]?.includes(show.id)) return false;
    return [show.artist, show.city, show.venue, show.title, ...show.artists, ...show.tags].join(" ").toLowerCase().includes(q)
      && (!filters.city || show.city === filters.city) && (!filters.venue || show.venue === filters.venue)
      && (!filters.artist || show.artist === filters.artist || show.artists.includes(filters.artist)) && (!filters.year || show.date.startsWith(filters.year))
      && (!filters.rating || Math.floor(show.rating ?? 0) === Number(filters.rating))
      && (!filters.type || show.type === filters.type) && (!filters.tag || show.tags.includes(filters.tag));
  });
  const years = [...new Set(visible.map((show) => show.date.slice(0, 4)))].sort().reverse();
  const chooseTab = (item: DiaryTab) => { setList(""); setParams({ tab: tabSlug[item], ...(view === "calendar" ? { view: "grid" } : {}) }); };
  const uniq = (xs: string[]) => [...new Set(xs)].sort((a, b) => a.localeCompare(b));
  const filterOptions: Record<FilterKey, string[]> = {
    year: uniq(shows.map((show) => show.date.slice(0, 4))).reverse(),
    city: uniq(shows.map((show) => show.city)),
    artist: uniq(shows.flatMap((show) => [show.artist, ...show.artists])),
    venue: uniq(shows.flatMap((show) => (show.venue ? [show.venue] : []))),
    rating: ["5", "4", "3", "2", "1"],
    type: (Object.keys(EVENT_TYPE_LABEL) as EventType[]).filter((t) => shows.some((show) => show.type === t)),
    tag: uniq(shows.flatMap((show) => show.tags)),
    sort: ["rating"],
  };

  return (
    <div data-node-id={view === "calendar" ? "2:49" : "2:23"}>
      <header className="flex items-start justify-between gap-3">
        <h1 className="font-heavy text-[35px] leading-[1.15] font-extrabold tracking-[-.04em] lg:text-[43px]">Diary</h1>
        {owner && <LogButton onClick={log} />}
      </header>
      <div className="mt-3 flex flex-wrap items-center justify-between gap-x-8 lg:mt-4">
        <div role="group" aria-label="Diary collection" className="flex flex-wrap gap-x-[clamp(11px,5vw,32px)]">
          {tabs.map((item) => <button key={item} type="button" aria-pressed={tab === item} onClick={() => chooseTab(item)}
            className="relative min-h-11 cursor-pointer font-regular text-[12px] whitespace-nowrap text-muted after:absolute after:inset-x-0 after:bottom-0 after:h-0.5 after:bg-transparent hover:text-ink aria-pressed:font-strong aria-pressed:font-bold aria-pressed:text-ink aria-pressed:after:bg-ice sm:text-[14px]">{item}</button>)}
        </div>
        <div className="flex min-w-0 flex-1 items-center justify-between gap-1 max-sm:basis-full sm:max-w-[368px]">
          <label className="flex min-w-0 flex-1 items-center gap-2 py-2 text-muted">
            <Image file={icon.search} className="shrink-0" /><input aria-label="Search diary" placeholder="Search diary" type="search" value={query} onChange={(event) => setQuery(event.target.value)} className="min-h-7 w-full min-w-0 font-regular text-[13px] text-ink placeholder:text-muted" />
          </label>
          <button type="button" className={toolbar} aria-label="Filters" aria-haspopup="dialog" aria-pressed={activeFilters.length > 0} onClick={() => setFilterOpen(true)}><Image file={icon.filter} /></button>
          <div role="group" aria-label="Diary view" className="flex">
            {views.map((item) => <button key={item} type="button" aria-label={`${nameOf(item)} view`} aria-pressed={view === item} className={`${toolbar} max-[375px]:w-9 max-sm:w-10`} onClick={() => setView(item)}>
              <Image file={item === "grid" ? (view === "grid" ? icon.grid : icon.gridOff) : item === "calendar" && view === "calendar" ? icon.calendarOn : icon[item]} />
            </button>)}
          </div>
        </div>
      </div>
      {activeFilters.length > 0 && <div className="mt-3 flex flex-wrap gap-2">
        {activeFilters.map((key) => <button key={key} type="button" className={dark} aria-label={`Remove ${key} filter: ${filters[key]}`} onClick={() => setFilters({ [key]: "" })}>{filterLabel(key, filters[key])} &nbsp;×</button>)}
      </div>}
      {tab === "Lists" && <div className="mt-4 flex flex-wrap gap-2">
        {Object.keys(lists).map((item) => <button key={item} type="button" className={list === item ? light : dark} aria-pressed={list === item} onClick={() => setList(item === list ? "" : item)}>{item}</button>)}
        {!Object.keys(lists).length && <p className="text-sm text-muted">Open a show to add it to a list.</p>}
        <Link href={`/${u}/lists`} className="inline-flex min-h-11 items-center font-strong text-[12px] font-bold text-ice hover:underline">{owner ? "Manage lists ↗" : "All lists ↗"}</Link>
      </div>}
      {tab === "Want to see" && <div className="mt-4 flex flex-wrap items-center gap-x-6">
        <p className="text-sm text-muted">Shows you’re going to.</p>
        <Link href={`/${u}/want-to-see`} className="inline-flex min-h-11 items-center font-strong text-[12px] font-bold text-ice hover:underline">Artists you want to see ↗</Link>
      </div>}
      {view === "calendar" ? <Calendar month={month} setMonth={setMonth} shows={visible} open={open} /> : <div className="mt-5 space-y-9">
        {years.map((year) => {
          const entries = visible.filter((show) => show.date.startsWith(year));
          const items = filters.sort === "rating" ? [...entries].sort((a, b) => (b.rating ?? 0) - (a.rating ?? 0) || orderDate(b, a)) : entries;
          return <section key={year} aria-label={year}>
            <h2 className="mb-3 font-heavy text-[22px] font-extrabold lg:text-[23px]">{year}</h2>
            <div className={view === "timeline" ? "grid gap-2" : "grid grid-cols-2 gap-x-6 gap-y-8 sm:grid-cols-3 lg:grid-cols-5 lg:gap-x-[26px]"}>
              {items.map((show) => <div key={show.id}><ShowCard show={show} open={open} variant={view} /></div>)}
            </div>
          </section>;
        })}
        {!years.length && <p className="rounded-lg bg-panel p-5 text-sm text-muted">{shows.length ? "No shows match this view or search." : "No shows yet."}</p>}
      </div>}
      {logging && <LogShowDialog close={() => setLogging(false)} />}
      {filterOpen && <Dialog title="Filters" close={() => setFilterOpen(false)}>
        <form className="grid gap-4" onSubmit={(event) => { event.preventDefault(); setFilterOpen(false); }}>
          {(Object.entries(filterOptions) as [FilterKey, string[]][]).filter(([key, options]) => key !== "tag" || options.length > 0).map(([key, options]) => <label key={key} className="grid gap-1 text-sm">
            {nameOf(key)}<select className={field} value={filters[key]} onChange={(event) => setFilters({ [key]: event.target.value })}><option value="">{key === "sort" ? "Date" : "Any"}</option>
              {options.map((option) => <option key={option} value={option}>{key === "sort" ? "Rating" : filterLabel(key, option)}</option>)}
            </select>
          </label>)}
          <div className="flex flex-wrap gap-2"><button className={light} type="submit">Done</button><button className={dark} type="button" onClick={clearFilters}>Clear all filters</button></div>
        </form>
      </Dialog>}
    </div>
  );
}
