import { getEntries } from "./selectors";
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
};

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

export interface Personality {
  key: string;
  name: string;
  tagline: string;
  description: string;
  colors: [string, string];
  traits: { label: string; value: number }[];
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
  personality: Personality;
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
  const cityMap = new Map<string, CityStat>();
  for (const e of entries) {
    const k = `${e.venue.city}|${e.venue.countryCode}`;
    const c = cityMap.get(k);
    if (c) {
      c.count++;
      c.entries.push(e);
    } else
      cityMap.set(k, { city: e.venue.city, country: e.venue.country, countryCode: e.venue.countryCode, lat: e.venue.lat, lng: e.venue.lng, count: 1, entries: [e] });
  }
  const cities = [...cityMap.values()].sort((a, b) => b.count - a.count);
  const countries = [...countBy(entries, (e) => e.venue.countryCode).values()]
    .map(({ item, count }) => ({ item: { name: item.venue.country, code: item.venue.countryCode }, count }))
    .sort((a, b) => b.count - a.count);

  // Venues
  const venueCounts = [...countBy(entries, (e) => e.venue.id).values()].map(({ item, count }) => {
    const rated = entries.filter((e) => e.venue.id === item.venue.id && e.review?.rating).map((e) => e.review!.rating!);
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
      cities: new Set(ye.map((e) => e.venue.city + e.venue.countryCode)).size,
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
  const home = lib.venues.find((v) => v.city.toLowerCase() === lib.user.homeCity.toLowerCase());
  const kmTravelled = home ? Math.round(entries.reduce((s, e) => s + 2 * haversineKm(home, e.venue), 0)) : 0;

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
    personality: null as unknown as Personality,
  };
  stats.personality = derivePersonality(stats);
  return stats;
}

/* ------------------------------------------------------------ personality */

const ARCHETYPES: Omit<Personality, "traits">[] = [
  { key: "nomad", name: "The Midnight Nomad", tagline: "Follows the bassline across borders.", description: "You go where the music goes, usually after midnight and often across a border. Planes, warehouses, sunrise sets. Home is wherever the kick drum is.", colors: ["#B9A6FF", "#2E5BFF"] },
  { key: "pilgrim", name: "The Festival Pilgrim", tagline: "Wristbands are your passport stamps.", description: "Three days, eleven stages, one battery pack. You build your year around lineups and treat set clashes like a sport.", colors: ["#D4FF3A", "#FF7A2F"] },
  { key: "romantic", name: "The Front Row Romantic", tagline: "Knows every word. Sings every word.", description: "You're here for the songs, the singalongs and the encore. If there's barrier, you're on it.", colors: ["#FF4FA3", "#FFD84D"] },
  { key: "purist", name: "The Basement Purist", tagline: "No phones. Just the four-four.", description: "Dark rooms, long sets, strict door policies. You go for the journey, not the drop.", colors: ["#2E5BFF", "#0B0B0F"] },
  { key: "devotee", name: "The Loyal Devotee", tagline: "Once is never enough.", description: "When you love an artist, you love them in every city, on every tour, in every era.", colors: ["#FF7A2F", "#FF4FA3"] },
];

function derivePersonality(s: Stats): Personality {
  const n = Math.max(1, s.totalEvents);
  const electronic = s.genres.filter((g) => ELECTRONIC.includes(g.genre)).reduce((a, g) => a + g.share, 0);
  const late = s.lateNights / n;
  const travel = Math.min(1, s.countries.length / 5);
  const fest = s.festivals / n;
  const clubby = (s.typeCounts.rave + s.typeCounts.dj_set) / n;
  const techno = s.genres.filter((g) => g.genre === "Techno" || g.genre === "Melodic Techno").reduce((a, g) => a + g.share, 0);
  const songy = s.genres.filter((g) => ["Pop", "Indie / Alt", "Hip-Hop & R&B", "Soul & Funk"].includes(g.genre)).reduce((a, g) => a + g.share, 0);
  const concerty = (s.typeCounts.concert + s.typeCounts.gig) / n;
  const loyalty = s.mostSeenArtist ? Math.min(1, (s.mostSeenArtist.count - 1) / Math.max(3, n / 6)) : 0;

  const scores: Record<string, number> = {
    nomad: late * 0.35 + travel * 0.35 + electronic * 0.3,
    pilgrim: fest * 1.3 + Math.min(1, s.setsSeen / n / 3) * 0.3,
    romantic: songy * 0.55 + concerty * 0.45,
    purist: techno * 0.5 + clubby * 0.5,
    devotee: loyalty * 0.8,
  };
  const winner = Object.entries(scores).sort((a, b) => b[1] - a[1])[0][0];
  const base = ARCHETYPES.find((a) => a.key === winner)!;
  return {
    ...base,
    traits: [
      { label: "After dark", value: late },
      { label: "Passport", value: travel },
      { label: "Electronic", value: electronic },
      { label: "Festival", value: fest },
      { label: "Singalong", value: songy },
    ],
  };
}

export function fmtRating(r: number | null | undefined) {
  if (r == null) return "–";
  return r.toFixed(1).replace(/\.0$/, "");
}
