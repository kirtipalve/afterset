import { findPlace } from "./geo";
import { getEntries, hasCountry, located } from "./selectors";
import type { Artist, Entry, EventType, Friend, Genre, Library, Venue } from "./types";
import { parseDate, yearOf } from "./util";

export const GENRE_COLORS: Record<Genre, string> = {
  House: "#D4FF3A",
  "Melodic Techno": "#B9A6FF",
  Techno: "#2E5BFF",
  "Indie Electronic": "#FF4FA3",
  Bass: "#FF7A2F",
  Pop: "#FFD84D",
  "Indie / Alt": "#7CE7C9",
  "Hip-Hop & R&B": "#F25F5C",
  "Soul & Funk": "#E8B4FF",
  Other: "#9A9EA6",
  Unknown: "#5F636B",
};

/** One key per city: the same name in the same country is the same city. */
export const cityKey = (p: { city: string; countryCode: string }) => `${p.city.trim().toLowerCase()}|${p.countryCode}`;

export const ELECTRONIC: Genre[] = ["House", "Melodic Techno", "Techno", "Indie Electronic", "Bass"];

export interface Counted<T> {
  item: T;
  count: number;
}

export interface CityStat {
  city: string;
  country: string;
  countryCode: string;
  lat: number;
  lng: number;
  count: number;
  entries: Entry[];
}

export interface YearStat {
  year: number;
  events: number;
  artists: number;
  festivals: number;
  cities: number;
  avgRating: number | null;
  topGenre: Genre | null;
}

export interface Stats {
  scope: "all" | number;
  entries: Entry[];
  totalEvents: number;
  uniqueArtists: number;
  setsSeen: number;
  festivals: number;
  cities: CityStat[];
  countries: Counted<{ name: string; code: string }>[];
  topArtists: Counted<Artist>[];
  mostSeenArtist: Counted<Artist> | null;
  favouriteVenue: (Counted<Venue> & { avgRating: number | null }) | null;
  topVenues: Counted<Venue>[];
  genres: { genre: Genre; count: number; share: number }[];
  monthCounts: number[]; // Jan..Dec
  busiestMonth: { month: number; count: number } | null;
  timeline: { key: string; year: number; month: number; count: number }[];
  topCompanion: Counted<Friend> | null;
  companions: Counted<Friend>[];
  soloNights: number;
  typeCounts: Record<EventType, number>;
  years: YearStat[];
  tasteEvolution: ({ year: number } & Partial<Record<Genre, number>>)[];
  avgRating: number | null;
  fiveStarNights: number;
  lateNights: number; // main act on at or after 10pm
  firstTimers: Artist[]; // artists first seen in this scope (relevant for a year)
  favouriteEntry: Entry | null;
  // Estimates: derived from assumptions, shown with an "est." label in the UI
  est: {
    hoursOfMusic: number;
    kmTravelled: number;
  };
}

const HOURS_BY_TYPE: Record<EventType, number> = { concert: 2, gig: 1.5, dj_set: 4, rave: 6, festival: 9 };

function festivalDays(e: Entry): number {
  if (e.event.type !== "festival" || !e.event.endDate) return 1;
  const d = (parseDate(e.event.endDate).getTime() - parseDate(e.event.startDate).getTime()) / 86400000;
  return Math.max(1, Math.round(d) + 1);
}

function haversineKm(a: { lat: number; lng: number }, b: { lat: number; lng: number }) {
  const R = 6371;
  const dLat = ((b.lat - a.lat) * Math.PI) / 180;
  const dLng = ((b.lng - a.lng) * Math.PI) / 180;
  const s = Math.sin(dLat / 2) ** 2 + Math.cos((a.lat * Math.PI) / 180) * Math.cos((b.lat * Math.PI) / 180) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(s));
}

function countBy<T>(items: T[], key: (t: T) => string): Map<string, { item: T; count: number }> {
  const m = new Map<string, { item: T; count: number }>();
  for (const it of items) {
    const k = key(it);
    const cur = m.get(k);
    if (cur) cur.count++;
    else m.set(k, { item: it, count: 1 });
  }
  return m;
}

function isLate(time?: string) {
  if (!time) return false;
  const h = Number(time.split(":")[0]);
  return h >= 22 || h < 6;
}

export function computeStats(lib: Library, scope: "all" | number = "all"): Stats {
  const all = getEntries(lib);
  const entries = scope === "all" ? all : all.filter((e) => yearOf(e.event.startDate) === scope);

  // Artists come from attended performances only: one count per artist per event.
  const artistHits: Artist[] = [];
  for (const e of entries) for (const a of new Set(e.artists)) artistHits.push(a);
  const artistCounts = [...countBy(artistHits, (a) => a.id).values()].sort((a, b) => b.count - a.count || a.item.name.localeCompare(b.item.name));

  const setsSeen = entries.reduce((s, e) => s + e.performances.length, 0);

  // Cities & countries
  // Cities come from the venue or, for shows logged without one, the show's own city.
  const cityMap = new Map<string, CityStat>();
  for (const e of entries) {
    const p = e.place;
    if (!p.city) continue;
    const k = cityKey(p);
    const c = cityMap.get(k);
    if (c) {
      c.count++;
      c.entries.push(e);
      if (!located(c) && located(p)) Object.assign(c, { lat: p.lat, lng: p.lng });
    } else cityMap.set(k, { city: p.city, country: p.country, countryCode: p.countryCode, lat: p.lat, lng: p.lng, count: 1, entries: [e] });
  }
  const cities = [...cityMap.values()].sort((a, b) => b.count - a.count);
  const countries = [...countBy(entries.filter((e) => hasCountry(e.place)), (e) => e.place.countryCode).values()]
    .map(({ item, count }) => ({ item: { name: item.place.country, code: item.place.countryCode }, count }))
    .sort((a, b) => b.count - a.count);

  // Venues: only shows that have one
  const withVenue = entries.filter((e): e is Entry & { venue: Venue } => !!e.venue);
  const venueCounts = [...countBy(withVenue, (e) => e.venue.id).values()].map(({ item, count }) => {
    const rated = withVenue.filter((e) => e.venue.id === item.venue.id && e.review?.rating).map((e) => e.review!.rating!);
    return { item: item.venue, count, avgRating: rated.length ? rated.reduce((a, b) => a + b, 0) / rated.length : null };
  });
  venueCounts.sort((a, b) => b.count - a.count || (b.avgRating ?? 0) - (a.avgRating ?? 0));

  // Genres, weighted by sets seen (a festival where you saw 5 house DJs adds 5 to House)
  const genreHits = entries.flatMap((e) => e.artists.map((a) => a.genre));
  const genreTotal = genreHits.length || 1;
  const genres = [...countBy(genreHits, (g) => g).values()]
    .map(({ item, count }) => ({ genre: item, count, share: count / genreTotal }))
    .sort((a, b) => b.count - a.count);

  // Months
  const monthCounts = Array(12).fill(0) as number[];
  for (const e of entries) monthCounts[parseDate(e.event.startDate).getMonth()]++;
  const maxMonth = Math.max(...monthCounts);
  const busiestMonth = entries.length ? { month: monthCounts.indexOf(maxMonth), count: maxMonth } : null;

  // Timeline (every month from first to last entry in scope)
  const timeline: Stats["timeline"] = [];
  if (entries.length) {
    const sorted = [...entries].sort((a, b) => a.event.startDate.localeCompare(b.event.startDate));
    const start = parseDate(scope === "all" ? sorted[0].event.startDate : `${scope}-01-01`);
    const end = parseDate(scope === "all" ? sorted[sorted.length - 1].event.startDate : `${scope}-12-01`);
    const cur = new Date(start.getFullYear(), start.getMonth(), 1);
    while (cur <= end) {
      const y = cur.getFullYear();
      const m = cur.getMonth();
      timeline.push({
        key: `${y}-${String(m + 1).padStart(2, "0")}`,
        year: y,
        month: m,
        count: entries.filter((e) => {
          const d = parseDate(e.event.startDate);
          return d.getFullYear() === y && d.getMonth() === m;
        }).length,
      });
      cur.setMonth(cur.getMonth() + 1);
    }
  }

  // Companions
  const companions = [...countBy(entries.flatMap((e) => e.friends), (f) => f.id).values()].sort((a, b) => b.count - a.count);
  const soloNights = entries.filter((e) => e.friends.length === 0).length;

  const typeCounts: Record<EventType, number> = { concert: 0, festival: 0, dj_set: 0, rave: 0, gig: 0 };
  for (const e of entries) typeCounts[e.event.type]++;

  // Year-over-year, always computed across all years for comparison
  const yearsSet = [...new Set(all.map((e) => yearOf(e.event.startDate)))].sort();
  const years: YearStat[] = yearsSet.map((y) => {
    const ye = all.filter((e) => yearOf(e.event.startDate) === y);
    const rated = ye.map((e) => e.review?.rating).filter((r): r is number => typeof r === "number");
    const g = [...countBy(ye.flatMap((e) => e.artists.map((a) => a.genre)), (x) => x).values()].sort((a, b) => b.count - a.count);
    return {
      year: y,
      events: ye.length,
      artists: new Set(ye.flatMap((e) => e.artists.map((a) => a.id))).size,
      festivals: ye.filter((e) => e.event.type === "festival").length,
      cities: new Set(ye.filter((e) => e.place.city).map((e) => cityKey(e.place))).size,
      avgRating: rated.length ? rated.reduce((a, b) => a + b, 0) / rated.length : null,
      topGenre: g[0]?.item ?? null,
    };
  });

  const tasteEvolution = yearsSet.map((y) => {
    const hits = all.filter((e) => yearOf(e.event.startDate) === y).flatMap((e) => e.artists.map((a) => a.genre));
    const row: { year: number } & Partial<Record<Genre, number>> = { year: y };
    // Every genre gets a value (0 if absent), otherwise stacked charts break
    for (const g of Object.keys(GENRE_COLORS) as Genre[]) row[g] = 0;
    for (const g of hits) row[g] = (row[g] ?? 0) + 1;
    for (const g of Object.keys(GENRE_COLORS) as Genre[]) row[g] = hits.length ? Math.round(((row[g] ?? 0) / hits.length) * 100) : 0;
    return row;
  });

  const rated = entries.map((e) => e.review?.rating).filter((r): r is number => typeof r === "number");
  const avgRating = rated.length ? rated.reduce((a, b) => a + b, 0) / rated.length : null;

  // First-timers: artists whose earliest attended performance falls in scope
  const firstSeen = new Map<string, string>();
  for (const e of all) for (const a of e.artists) {
    const prev = firstSeen.get(a.id);
    if (!prev || e.event.startDate < prev) firstSeen.set(a.id, e.event.startDate);
  }
  const firstTimers = artistCounts.map((c) => c.item).filter((a) => scope === "all" || yearOf(firstSeen.get(a.id)!) === scope);

  const favouriteEntry =
    [...entries].sort((a, b) => (b.review?.rating ?? 0) - (a.review?.rating ?? 0) || b.photos.length - a.photos.length || b.artists.length - a.artists.length)[0] ?? null;

  // Estimates
  const hoursOfMusic = entries.reduce((s, e) => s + HOURS_BY_TYPE[e.event.type] * festivalDays(e), 0);
  const homeCity = lib.user.homeCity.trim().toLowerCase();
  const home = homeCity ? all.map((e) => e.place).find((p) => p.city.toLowerCase() === homeCity && located(p)) ?? findPlace(homeCity) : undefined;
  const kmTravelled = home ? Math.round(entries.filter((e) => located(e.place)).reduce((s, e) => s + 2 * haversineKm(home, e.place), 0)) : 0;

  const lateNights = entries.filter((e) => isLate(e.performances.find((p) => p.startTime)?.startTime)).length;

  const stats: Stats = {
    scope,
    entries,
    totalEvents: entries.length,
    uniqueArtists: artistCounts.length,
    setsSeen,
    festivals: typeCounts.festival,
    cities,
    countries,
    topArtists: artistCounts,
    mostSeenArtist: artistCounts[0] ?? null,
    favouriteVenue: venueCounts[0] ?? null,
    topVenues: venueCounts,
    genres,
    monthCounts,
    busiestMonth,
    timeline,
    topCompanion: companions[0] ?? null,
    companions,
    soloNights,
    typeCounts,
    years,
    tasteEvolution,
    avgRating,
    fiveStarNights: rated.filter((r) => r >= 5).length,
    lateNights,
    firstTimers,
    favouriteEntry,
    est: { hoursOfMusic, kmTravelled },
  };
  return stats;
}

export function fmtRating(r: number | null | undefined) {
  if (r == null) return "–";
  return r.toFixed(1).replace(/\.0$/, "");
}
