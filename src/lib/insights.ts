/**
 * Stats insights: Music DNA, By the Numbers and Wrapped.
 *
 * Everything here is derived from shows the person logged as attended: dates, venues,
 * cities, the sets they saw, festivals, ratings. Nothing comes from streaming or listening
 * data. Where the data cannot support a figure (no venue capacities, thin genre tags,
 * too few shows) the figure is left out rather than guessed.
 */
import { findPlace } from "./geo";
import { getEntries, hasCountry, located } from "./selectors";
import { isNamedGenre, type Artist, type Entry, type EventType, type Genre, type Library, type Venue } from "./types";
import { parseDate, yearOf } from "./util";

export type Scope = "all" | number;

/** A "small room": venues of this capacity or less. */
export const SMALL_ROOM = 2000;
/** Fewest shows before a personality is worth reading. */
export const DNA_MIN_SHOWS = 3;

const DAY = 86400000;
const endOf = (e: Entry) => e.event.endDate ?? e.event.startDate;
const dayDiff = (a: string, b: string) => Math.round((parseDate(b).getTime() - parseDate(a).getTime()) / DAY);

function km(a: { lat: number; lng: number }, b: { lat: number; lng: number }) {
  const R = 6371;
  const dLat = ((b.lat - a.lat) * Math.PI) / 180;
  const dLng = ((b.lng - a.lng) * Math.PI) / 180;
  const s = Math.sin(dLat / 2) ** 2 + Math.cos((a.lat * Math.PI) / 180) * Math.cos((b.lat * Math.PI) / 180) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(s));
}

/* ------------------------------------------------------------------ facts */

export interface ArtistFact {
  artist: Artist;
  /** Shows in scope where you saw them. */
  count: number;
  /** Shows up to the end of the scope where you saw them. */
  total: number;
  first: Entry;
  last: Entry;
}

export interface CityFact {
  city: string;
  country: string;
  code: string;
  lat: number;
  lng: number;
  count: number;
}

export interface Facts {
  scope: Scope;
  /** Attended shows in scope, oldest first. */
  entries: Entry[];
  shows: number;
  artists: ArtistFact[];
  /** Artists seen for the very first time within the scope. */
  newArtists: Artist[];
  sightings: number;
  returnSightings: number;
  /** Share of artist sightings that were a return to someone you'd seen before. */
  repeatRate: number;
  /** Share of artists in scope you've seen at two or more shows (up to the end of scope). */
  repeatArtistShare: number;
  showsWithNew: number;
  showsWithArtists: number;
  festivals: Entry[];
  festivalDays: number;
  festivalSets: number;
  cities: CityFact[];
  countries: { name: string; code: string; count: number }[];
  home: { city: string; lat: number; lng: number; fromProfile: boolean } | null;
  awayShows: number;
  farthest: { entry: Entry; km: number } | null;
  topArtist: ArtistFact | null;
  topVenue: { venue: Venue; count: number } | null;
  monthCounts: number[];
  busiestMonth: { month: number; count: number } | null;
  /** Every year with shows, across all time. */
  years: { year: number; shows: number; newArtists: number }[];
  busiestYear: { year: number; shows: number } | null;
  genres: { reliable: boolean; shares: { genre: Genre; count: number; share: number }[]; evenness: number };
  typeCounts: Record<EventType, number>;
  longestGap: { days: number; from: Entry; to: Entry } | null;
  /** Rated shows, best first. */
  rated: Entry[];
  /** Shows a month over the active period. */
  perMonth: number;
  smallRooms: { known: number; small: number; venues: Venue[] };
  topCompanion: { name: string; count: number } | null;
}

const NAMED_GENRE = isNamedGenre;

function evenness(counts: number[]) {
  const total = counts.reduce((a, b) => a + b, 0);
  const k = counts.filter((c) => c > 0).length;
  if (total === 0 || k < 2) return 0;
  const h = -counts.filter((c) => c > 0).reduce((s, c) => s + (c / total) * Math.log(c / total), 0);
  // Normalised by the most genres this many sightings could span (at most the 9 named genres)
  return h / Math.log(Math.min(9, total));
}

const facts = new WeakMap<Library, Map<string, Facts>>();

export function getFacts(lib: Library, scope: Scope = "all"): Facts {
  let byScope = facts.get(lib);
  if (!byScope) facts.set(lib, (byScope = new Map()));
  const key = String(scope);
  const hit = byScope.get(key);
  if (hit) return hit;
  const f = computeFacts(lib, scope);
  byScope.set(key, f);
  return f;
}

function computeFacts(lib: Library, scope: Scope): Facts {
  const all = [...getEntries(lib)].sort((a, b) => a.event.startDate.localeCompare(b.event.startDate) || a.attendance.id.localeCompare(b.attendance.id));
  const inScope = (e: Entry) => scope === "all" || yearOf(e.event.startDate) === scope;
  const upto = scope === "all" ? all : all.filter((e) => yearOf(e.event.startDate) <= scope);
  const entries = all.filter(inScope);

  // Artists: one sighting per artist per show
  const seen = new Map<string, ArtistFact>();
  let sightings = 0, returnSightings = 0, showsWithNew = 0, showsWithArtists = 0;
  const newArtists: Artist[] = [];
  const scoped = new Map<string, ArtistFact>();
  for (const e of upto) {
    const artists = [...new Map(e.artists.map((a) => [a.id, a])).values()];
    const counted = inScope(e);
    if (counted && artists.length) showsWithArtists++;
    let introduced = false;
    for (const a of artists) {
      const prev = seen.get(a.id);
      const fact = prev ?? { artist: a, count: 0, total: 0, first: e, last: e };
      fact.total++;
      fact.last = e;
      seen.set(a.id, fact);
      if (!counted) continue;
      sightings++;
      if (prev) returnSightings++;
      else {
        introduced = true;
        newArtists.push(a);
      }
      fact.count++;
      scoped.set(a.id, fact);
    }
    if (counted && introduced) showsWithNew++;
  }
  const artists = [...scoped.values()].sort((a, b) => b.count - a.count || b.total - a.total || a.artist.name.localeCompare(b.artist.name));
  const topArtist = artists[0] && artists[0].count >= 2 ? artists[0] : null;

  // Places
  const cityMap = new Map<string, CityFact>();
  // Each show's city comes from its venue or, when it has none, from the show itself.
  for (const e of entries) {
    const p = e.place;
    if (!p.city) continue;
    const k = `${p.city.trim().toLowerCase()}|${p.countryCode}`;
    const c = cityMap.get(k);
    if (c) {
      c.count++;
      if (!located(c) && located(p)) Object.assign(c, { lat: p.lat, lng: p.lng });
    } else cityMap.set(k, { city: p.city, country: p.country, code: p.countryCode, lat: p.lat, lng: p.lng, count: 1 });
  }
  const cities = [...cityMap.values()].sort((a, b) => b.count - a.count || a.city.localeCompare(b.city));
  const countryMap = new Map<string, { name: string; code: string; count: number }>();
  for (const e of entries) {
    if (!hasCountry(e.place)) continue;
    const c = countryMap.get(e.place.countryCode);
    if (c) c.count++;
    else countryMap.set(e.place.countryCode, { name: e.place.country, code: e.place.countryCode, count: 1 });
  }
  const countries = [...countryMap.values()].sort((a, b) => b.count - a.count);

  // Home: the profile's home city, or else the city you've been to most
  const homeName = lib.user.homeCity?.trim().toLowerCase();
  const homeVenue = homeName ? all.map((e) => e.place).find((p) => p.city.toLowerCase() === homeName && located(p)) : undefined;
  const homePlace = homeName && !homeVenue ? findPlace(homeName) : undefined;
  const allCityCounts = new Map<string, { city: string; lat: number; lng: number; n: number }>();
  for (const e of all) {
    if (!e.place.city || !located(e.place)) continue;
    const k = e.place.city.toLowerCase();
    const c = allCityCounts.get(k);
    if (c) c.n++;
    else allCityCounts.set(k, { city: e.place.city, lat: e.place.lat, lng: e.place.lng, n: 1 });
  }
  const mostVisited = [...allCityCounts.values()].sort((a, b) => b.n - a.n)[0];
  const home = homeVenue
    ? { city: homeVenue.city, lat: homeVenue.lat, lng: homeVenue.lng, fromProfile: true }
    : homePlace
      ? { city: homePlace.city, lat: homePlace.lat, lng: homePlace.lng, fromProfile: true }
      : mostVisited
        ? { city: mostVisited.city, lat: mostVisited.lat, lng: mostVisited.lng, fromProfile: false }
        : null;
  const awayShows = home ? entries.filter((e) => e.place.city && e.place.city.toLowerCase() !== home.city.toLowerCase()).length : 0;
  let farthest: Facts["farthest"] = null;
  if (home)
    for (const e of entries) {
      if (e.place.city.toLowerCase() === home.city.toLowerCase() || !located(e.place)) continue;
      const d = km(home, e.place);
      if (!farthest || d > farthest.km) farthest = { entry: e, km: Math.round(d) };
    }

  // Venues: only shows logged with one
  const venueMap = new Map<string, { venue: Venue; count: number }>();
  for (const e of entries) {
    if (!e.venue) continue;
    const v = venueMap.get(e.venue.id);
    if (v) v.count++;
    else venueMap.set(e.venue.id, { venue: e.venue, count: 1 });
  }
  const venueList = [...venueMap.values()].sort((a, b) => b.count - a.count || a.venue.name.localeCompare(b.venue.name));
  const topVenue = venueList[0] && venueList[0].count >= 2 ? venueList[0] : null;

  // Time
  const monthCounts = Array(12).fill(0) as number[];
  for (const e of entries) monthCounts[parseDate(e.event.startDate).getMonth()]++;
  const max = Math.max(0, ...monthCounts);
  const busiestMonth = entries.length ? { month: monthCounts.indexOf(max), count: max } : null;

  const firstYear = new Map<string, number>();
  for (const e of all) for (const a of e.artists) if (!firstYear.has(a.id)) firstYear.set(a.id, yearOf(e.event.startDate));
  const yearSet = [...new Set(all.map((e) => yearOf(e.event.startDate)))].sort((a, b) => a - b);
  const years = yearSet.map((y) => ({
    year: y,
    shows: all.filter((e) => yearOf(e.event.startDate) === y).length,
    newArtists: [...firstYear.values()].filter((fy) => fy === y).length,
  }));
  const busiestYear = years.length ? years.reduce((a, b) => (b.shows > a.shows ? b : a)) : null;

  let longestGap: Facts["longestGap"] = null;
  for (let i = 1; i < entries.length; i++) {
    const days = dayDiff(endOf(entries[i - 1]), entries[i].event.startDate);
    if (days > 0 && (!longestGap || days > longestGap.days)) longestGap = { days, from: entries[i - 1], to: entries[i] };
  }

  let perMonth = 0;
  if (entries.length) {
    let months: number;
    if (scope === "all") {
      const a = parseDate(entries[0].event.startDate), b = parseDate(entries[entries.length - 1].event.startDate);
      months = (b.getFullYear() - a.getFullYear()) * 12 + b.getMonth() - a.getMonth() + 1;
    } else {
      const now = new Date();
      months = scope < now.getFullYear() ? 12 : scope === now.getFullYear() ? now.getMonth() + 1 : 12;
    }
    perMonth = entries.length / Math.max(1, months);
  }

  // Genres: only trusted when most sets carry a named genre
  const genreHits = entries.flatMap((e) => e.artists.map((a) => a.genre));
  const named = genreHits.filter(NAMED_GENRE);
  const genreCounts = new Map<Genre, number>();
  for (const g of named) genreCounts.set(g, (genreCounts.get(g) ?? 0) + 1);
  const shares = [...genreCounts.entries()].map(([genre, count]) => ({ genre, count, share: count / named.length })).sort((a, b) => b.count - a.count);
  const reliable = named.length >= 5 && named.length / Math.max(1, genreHits.length) >= 0.6;

  const typeCounts: Record<EventType, number> = { concert: 0, festival: 0, dj_set: 0, rave: 0, gig: 0 };
  for (const e of entries) typeCounts[e.event.type]++;
  const festivals = entries.filter((e) => e.event.type === "festival");

  // Room size is unknown for shows without a venue, so they never count as small or large.
  const withCapacity = entries.filter((e): e is Entry & { venue: Venue } => typeof e.venue?.capacity === "number" && e.venue.capacity > 0);
  const small = withCapacity.filter((e) => e.venue.capacity! <= SMALL_ROOM);

  const friendCounts = new Map<string, { name: string; count: number }>();
  for (const e of entries) for (const f of e.friends) {
    const c = friendCounts.get(f.id);
    if (c) c.count++;
    else friendCounts.set(f.id, { name: f.name, count: 1 });
  }
  const topFriend = [...friendCounts.values()].sort((a, b) => b.count - a.count)[0];

  return {
    scope,
    entries,
    shows: entries.length,
    artists,
    newArtists,
    sightings,
    returnSightings,
    repeatRate: sightings ? returnSightings / sightings : 0,
    repeatArtistShare: artists.length ? artists.filter((a) => a.total >= 2).length / artists.length : 0,
    showsWithNew,
    showsWithArtists,
    festivals,
    festivalDays: festivals.reduce((s, e) => s + (e.event.endDate ? dayDiff(e.event.startDate, e.event.endDate) + 1 : 1), 0),
    festivalSets: festivals.reduce((s, e) => s + e.performances.length, 0),
    cities,
    countries,
    home,
    awayShows,
    farthest,
    topArtist,
    topVenue,
    monthCounts,
    busiestMonth,
    years,
    busiestYear,
    genres: { reliable, shares, evenness: evenness([...genreCounts.values()]) },
    typeCounts,
    longestGap,
    rated: entries.filter((e) => typeof e.review?.rating === "number").sort((a, b) => b.review!.rating! - a.review!.rating! || b.event.startDate.localeCompare(a.event.startDate)),
    perMonth,
    smallRooms: { known: withCapacity.length, small: small.length, venues: [...new Map(small.map((e) => [e.venue.id, e.venue])).values()] },
    topCompanion: topFriend && topFriend.count >= 2 ? topFriend : null,
  };
}

/* -------------------------------------------------------------- Music DNA */

export type DimensionKey = "exploration" | "diversity" | "travel" | "loyalty" | "frequency";
export interface Dimension {
  key: DimensionKey;
  label: string;
  /** 0–1 */
  value: number;
  /** The facts behind the score, in words. */
  detail: string;
  /** The question this dimension answers, in plain words. */
  question: string;
  /** What a full bar takes, so the scale is never a mystery. */
  full: string;
  /** False when there's no data to judge by (not the same as a low score). Display only: the score still counts. */
  available: boolean;
}

export type ArchetypeKey = "nomad" | "loyalist" | "hopper" | "festival" | "underground";
export interface Archetype {
  key: ArchetypeKey;
  name: string;
  tagline: string;
  /** What it is based on, for the "how this works" note. */
  basis: string;
}

export const ARCHETYPES: Record<ArchetypeKey, Archetype> = {
  nomad: { key: "nomad", name: "Sonic Nomad", tagline: "The music moves. So do you.", basis: "cities and countries" },
  loyalist: { key: "loyalist", name: "The Loyalist", tagline: "Once is never enough.", basis: "artists you go back to" },
  hopper: { key: "hopper", name: "Genre Hopper", tagline: "No single sound holds you.", basis: "the spread of genres you see live" },
  festival: { key: "festival", name: "Festival Native", tagline: "Wristbands are your passport stamps.", basis: "festivals" },
  underground: { key: "underground", name: "Underground Explorer", tagline: "The best nights fit in small rooms.", basis: "small venues" },
};

export interface Dna {
  ready: boolean;
  archetype: Archetype | null;
  runnerUp: Archetype | null;
  /** 0–1 per archetype; null when the data cannot support it. */
  scores: Record<ArchetypeKey, number | null>;
  dimensions: Dimension[];
  /** Personal explanation, built from the person's own numbers. */
  explanation: string;
  facts: Facts;
}

const pct = (n: number) => `${Math.round(n * 100)}%`;
const times = (n: number) => (n === 2 ? "twice" : `${n} times`);
const plural = (n: number, one: string, many = `${one}s`) => `${n.toLocaleString("en-GB")} ${n === 1 ? one : many}`;
const list = (items: string[]) => (items.length <= 1 ? items.join("") : `${items.slice(0, -1).join(", ")} and ${items[items.length - 1]}`);

export function musicDna(lib: Library, scope: Scope = "all"): Dna {
  const f = getFacts(lib, scope);
  const n = Math.max(1, f.shows);
  const homeLabel = f.home ? (f.home.fromProfile ? f.home.city : `${f.home.city}, your most-visited city`) : "home";

  const exploration = f.showsWithArtists ? f.showsWithNew / f.showsWithArtists : 0;
  const diversity = f.genres.reliable
    ? f.genres.evenness
    : evenness(Object.values(f.typeCounts)) * 0.8; // show types only: a rougher signal, so capped lower
  const away = f.home ? f.awayShows / n : 0;
  const travel = Math.min(1, 0.5 * away + 0.25 * Math.min(1, (f.cities.length - 1) / 7) + 0.25 * Math.min(1, (f.countries.length - 1) / 3));
  const loyalty = Math.min(1, f.repeatArtistShare / 0.4);
  const frequency = Math.min(1, f.perMonth / 2);

  const dimensions: Dimension[] = [
    { key: "exploration", label: "Exploration", value: exploration, question: "How often a show brings someone new", full: "A full bar means every show brought someone new", detail: `${f.showsWithNew} of ${plural(f.showsWithArtists, "show")} introduced an artist you hadn’t seen before`, available: f.showsWithArtists > 0 },
    {
      key: "diversity", label: "Diversity", value: diversity, question: "How evenly your sets spread across genres", full: "A full bar means your nights spread evenly across many genres",
      detail: f.genres.reliable
        ? `${plural(f.genres.shares.length, "genre")}; the biggest, ${f.genres.shares[0].genre}, is ${pct(f.genres.shares[0].share)} of your sets`
        : "Not enough of your artists have a genre yet to judge this",
      // Without genre data the score falls back to show types; shown as not enough data, never as low
      available: f.genres.reliable,
    },
    { key: "travel", label: "Travel", value: travel, question: "How far your shows take you from home", full: "A full bar means most of your shows are away from home, across many cities and countries", detail: `${f.awayShows} of ${plural(f.shows, "show")} away from ${homeLabel}; ${plural(f.cities.length, "city", "cities")} in ${plural(f.countries.length, "country", "countries")}`, available: f.shows > 0 },
    { key: "loyalty", label: "Loyalty", value: loyalty, question: "How often you go back to the same artists", full: "A full bar means you go back to many of the artists you see", detail: `${f.artists.filter((a) => a.total >= 2).length} of ${plural(f.artists.length, "artist")} seen at more than one show`, available: f.artists.length > 0 },
    { key: "frequency", label: "Frequency", value: frequency, question: "How often you go out", full: "A full bar means you’re out several times a month", detail: `About ${f.perMonth < 1 ? f.perMonth.toFixed(1) : f.perMonth.toFixed(1).replace(/\.0$/, "")} ${f.perMonth === 1 ? "show" : "shows"} a month`, available: f.shows > 0 },
  ];

  const festShare = f.festivals.length / n;
  const smallShare = f.smallRooms.known ? f.smallRooms.small / f.smallRooms.known : 0;
  const scores: Record<ArchetypeKey, number | null> = {
    nomad: travel,
    loyalist: loyalty * 0.95,
    hopper: f.genres.reliable && f.genres.shares.length >= 3 ? Math.max(0, (f.genres.evenness - 0.55) / 0.45) : null,
    festival: f.festivals.length >= 2 ? Math.min(1, festShare / 0.35) : f.festivals.length ? Math.min(0.4, festShare) : 0,
    // Only when most shows have a known venue size
    underground: f.smallRooms.known >= 3 && f.smallRooms.known / n >= 0.5 ? Math.min(1, smallShare / 0.6) : null,
  };
  const ranked = (Object.entries(scores) as [ArchetypeKey, number | null][])
    .filter((x): x is [ArchetypeKey, number] => x[1] !== null)
    .sort((a, b) => b[1] - a[1]);
  const ready = f.shows >= DNA_MIN_SHOWS && ranked.length > 0 && ranked[0][1] > 0;
  const archetype = ready ? ARCHETYPES[ranked[0][0]] : null;
  const runnerUp = ready && ranked[1] && ranked[1][1] >= 0.35 ? ARCHETYPES[ranked[1][0]] : null;

  return { ready, archetype, runnerUp, scores, dimensions, explanation: archetype ? explain(archetype.key, f) : "", facts: f };
}

/** Why this type, in words only: names of places, artists and festivals, never counts. */
function explain(key: ArchetypeKey, f: Facts): string {
  const top = f.artists[0];
  switch (key) {
    case "nomad": {
      const places = list(f.cities.slice(0, 3).map((c) => c.city));
      const far = f.farthest && f.home ? ` Your furthest trip so far: ${f.farthest.entry.place.city}.` : "";
      return `Live music keeps taking you places${places ? `: ${places}${f.cities.length > 3 ? " and more" : ""}` : ""}.${far}`;
    }
    case "loyalist": {
      const others = f.artists.filter((a) => a.total >= 2 && a !== top).slice(0, 3).map((a) => a.artist.name);
      return `${top ? `${top.artist.name} keeps pulling you back` : "The same names keep pulling you back"}${others.length ? `, and so do ${list(others)}` : ""}. When someone gets you, you return.`;
    }
    case "hopper": {
      const g = f.genres.shares;
      const rest = list(g.slice(1, 3).map((x) => x.genre));
      return `${g[0].genre} leads${rest ? `, with ${rest} close behind` : ""}. No single sound holds you for long.`;
    }
    case "festival": {
      const names = list([...new Set(f.festivals.map((e) => e.event.name))].slice(0, 3));
      return `Your biggest nights come with a wristband${names ? `: ${names}` : ""}.`;
    }
    case "underground": {
      const rooms = list(f.smallRooms.venues.slice(0, 3).map((v) => v.name));
      return `You find your best nights in small rooms${rooms ? `, like ${rooms}` : ""}.`;
    }
  }
}

/* ------------------------------------------------------------- Wrapped */

export interface WrappedYear {
  year: number;
  facts: Facts;
  previous: Facts | null;
  dna: Dna;
  /** Artists you saw at two or more shows this year, or else old favourites you returned to. */
  keptComingBack: { artist: Artist; count: number; total: number }[];
  keptComingBackKind: "this-year" | "returning" | null;
  festivalNames: string[];
  night: Entry | null;
}

export function wrappedYear(lib: Library, year: number): WrappedYear {
  const facts = getFacts(lib, year);
  const prevYears = facts.years.filter((y) => y.year < year);
  const previous = prevYears.length ? getFacts(lib, prevYears[prevYears.length - 1].year) : null;
  const repeated = facts.artists.filter((a) => a.count >= 2).map((a) => ({ artist: a.artist, count: a.count, total: a.total }));
  const returning = facts.artists.filter((a) => a.total > a.count).map((a) => ({ artist: a.artist, count: a.count, total: a.total }));
  const night = facts.rated[0] ?? facts.entries.find((e) => e.attendance.liked) ?? null;
  return {
    year,
    facts,
    previous: previous && previous.shows ? previous : null,
    dna: musicDna(lib, year),
    // This year's repeats first, then old favourites you went back to
    keptComingBack: [...repeated, ...returning.filter((r) => !repeated.some((x) => x.artist.id === r.artist.id)).sort((a, b) => b.total - a.total)].slice(0, 5),
    keptComingBackKind: repeated.length ? "this-year" : returning.length ? "returning" : null,
    festivalNames: [...new Set(facts.festivals.map((e) => e.event.name))],
    night,
  };
}

/** Years with at least one attended show, newest first. */
export function showYears(lib: Library): number[] {
  return [...new Set(getEntries(lib).map((e) => yearOf(e.event.startDate)))].sort((a, b) => b - a);
}
