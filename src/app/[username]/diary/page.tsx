"use client";

import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Suspense, useMemo } from "react";
import { ProfilePage } from "@/components/Profile";
import { Btn, Empty, EntryCover, Icon, ShowRow, nthTime, monoDate } from "@/components/ui";
import { getEntries } from "@/lib/selectors";
import { EVENT_TYPE_LABEL, type Entry, type EventType, type Library } from "@/lib/types";
import { MONTHS_LONG, cn, parseDate, plural } from "@/lib/util";

export default function DiaryPage() {
  return (
    <ProfilePage tab="Diary">
      {({ lib, owner, u }) => (
        <Suspense>
          <Diary lib={lib} owner={owner} u={u} />
        </Suspense>
      )}
    </ProfilePage>
  );
}

const KEYS = ["year", "type", "rating", "artist", "venue", "city", "tag"] as const;
type Key = (typeof KEYS)[number];

function Diary({ lib, owner, u }: { lib: Library; owner: boolean; u: string }) {
  const sp = useSearchParams();
  const router = useRouter();
  const path = usePathname();
  const all = getEntries(lib);
  const grid = sp.get("view") === "grid";
  const sort = sp.get("sort") === "rating" ? "rating" : "date";
  const f = Object.fromEntries(KEYS.map((k) => [k, sp.get(k) ?? ""])) as Record<Key, string>;

  const set = (k: string, v: string) => {
    const next = new URLSearchParams(sp.toString());
    if (v) next.set(k, v);
    else next.delete(k);
    router.replace(`${path}${next.size ? `?${next}` : ""}`, { scroll: false });
  };

  const options = useMemo(() => {
    const uniq = (xs: string[]) => [...new Set(xs)].sort((a, b) => a.localeCompare(b));
    return {
      year: uniq(all.map((e) => e.event.startDate.slice(0, 4))).reverse(),
      type: (Object.keys(EVENT_TYPE_LABEL) as EventType[]).filter((t) => all.some((e) => e.event.type === t)),
      artist: uniq(all.flatMap((e) => e.artists.map((a) => a.name))),
      venue: uniq(all.map((e) => e.venue.name)),
      city: uniq(all.map((e) => e.venue.city)),
      tag: uniq(all.flatMap((e) => e.attendance.tags ?? [])),
    };
  }, [all]);

  const shown = all.filter(
    (e) =>
      (!f.year || e.event.startDate.startsWith(f.year)) &&
      (!f.type || e.event.type === f.type) &&
      (!f.rating || (e.review?.rating ?? 0) >= Number(f.rating)) &&
      (!f.artist || e.artists.some((a) => a.name === f.artist)) &&
      (!f.venue || e.venue.name === f.venue) &&
      (!f.city || e.venue.city === f.city) &&
      (!f.tag || (e.attendance.tags ?? []).includes(f.tag)),
  );
  if (sort === "rating") shown.sort((a, b) => (b.review?.rating ?? 0) - (a.review?.rating ?? 0) || b.event.startDate.localeCompare(a.event.startDate));
  const active = KEYS.filter((k) => f[k]).length;

  const groups: { key: string; label: string; items: Entry[] }[] = [];
  if (sort === "date") {
    for (const e of shown) {
      const d = parseDate(e.event.startDate);
      const key = e.event.startDate.slice(0, 7);
      const g = groups.at(-1);
      if (g?.key === key) g.items.push(e);
      else groups.push({ key, label: `${MONTHS_LONG[d.getMonth()]} ${d.getFullYear()}`.toUpperCase(), items: [e] });
    }
  } else groups.push({ key: "all", label: "BY RATING", items: shown });

  const select = (k: Key, label: string, opts: { v: string; l: string }[]) => (
    <label className={cn("filter-select", f[k] && "on")}>
      <span className="sr-only">{label}</span>
      <select value={f[k]} onChange={(e) => set(k, e.target.value)}>
        <option value="">{label}</option>
        {opts.map((o) => (
          <option key={o.v} value={o.v}>
            {o.l}
          </option>
        ))}
      </select>
      <Icon name="down" size={12} />
    </label>
  );

  return (
    <>
      <div className="ps-page-head">
        <div>
          <h1>Diary</h1>
          <p>
            {active ? `${shown.length} of ` : ""}
            {plural(all.length, "show")}
          </p>
        </div>
        <div className="view-toggle" role="group" aria-label="View">
          <button type="button" className={cn(!grid && "active")} onClick={() => set("view", "")} aria-label="List view" aria-pressed={!grid}>
            <Icon name="list" size={16} />
          </button>
          <button type="button" className={cn(grid && "active")} onClick={() => set("view", "grid")} aria-label="Grid view" aria-pressed={grid}>
            <Icon name="grid" size={16} />
          </button>
        </div>
      </div>

      {all.length > 0 && (
        <div className="filter-row">
          {select("year", "Year", options.year.map((v) => ({ v, l: v })))}
          {select("type", "Type", options.type.map((v) => ({ v, l: EVENT_TYPE_LABEL[v] })))}
          {select("rating", "Rating", [5, 4.5, 4, 3, 2].map((v) => ({ v: String(v), l: v === 5 ? "★★★★★" : `${v}★ and up` })))}
          {select("artist", "Artist", options.artist.map((v) => ({ v, l: v })))}
          {select("venue", "Venue", options.venue.map((v) => ({ v, l: v })))}
          {select("city", "City", options.city.map((v) => ({ v, l: v })))}
          {options.tag.length > 0 && select("tag", "Tag", options.tag.map((v) => ({ v, l: v })))}
          <label className={cn("filter-select", sort === "rating" && "on")}>
            <span className="sr-only">Sort</span>
            <select value={sort} onChange={(e) => set("sort", e.target.value === "date" ? "" : e.target.value)}>
              <option value="date">Sort: date</option>
              <option value="rating">Sort: rating</option>
            </select>
            <Icon name="down" size={12} />
          </label>
          {active > 0 && (
            <button type="button" className="filter-clear" onClick={() => router.replace(`${path}${grid ? "?view=grid" : ""}`, { scroll: false })}>
              Clear
            </button>
          )}
        </div>
      )}

      {all.length === 0 ? (
        <Empty icon="book" title="No shows yet" body="Once you add a show, your whole live history will live here.">
          {owner && (
            <Btn primary icon="plus" href="/add">
              Add your first show
            </Btn>
          )}
        </Empty>
      ) : shown.length === 0 ? (
        <Empty icon="search" title="Nothing matches those filters" body="Try clearing one or two." />
      ) : grid ? (
        <div className="diary-grid">
          {shown.map((e) => (
            <Link key={e.attendance.id} href={`/${u}/entry/${e.attendance.id}`}>
              <EntryCover entry={e} fluid />
              <strong>{e.event.name}</strong>
              <span>{monoDate(e.event.startDate)}</span>
            </Link>
          ))}
        </div>
      ) : (
        groups.map((g) => (
          <section key={g.key} className="diary-month">
            <div className="month-head">
              <span>{g.label}</span>
              <b>{plural(g.items.length, "SHOW")}</b>
            </div>
            <div className="diary-list">
              {g.items.map((e) => (
                <ShowRow key={e.attendance.id} entry={e} href={`/${u}/entry/${e.attendance.id}`} day={sort === "date"} repeat={nthTime(lib, all, e)} />
              ))}
            </div>
          </section>
        ))
      )}
    </>
  );
}
