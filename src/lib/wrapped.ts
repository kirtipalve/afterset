/**
 * Yearly Wrapped: everything one year's recap shows, from the same attended entries and the same
 * calculations as Stats (getFacts, musicDna, wrappedYear). Optional parts are null when the diary
 * cannot support them, so the player can leave those slides out.
 *
 * Definitions
 *  - A show is one attended entry. A festival counts once, however many sets you saw there.
 *  - Artists are counted by id. "New" means first in your logged history: no earlier entry has them.
 *  - Genre shares are of sets (artist sightings) whose artist has a named genre; sets without one
 *    are counted separately as unknown, never folded into a genre.
 *  - Festival editions are festival entries; the brand is the name without a trailing year.
 *  - Months and years use the show's own date (as logged, no time zone shift).
 *  - Crowd photos are show photos with an uploaded image. Fit photos are only those uploaded to
 *    Fit Check. Seeded sample art is never used as someone's memories.
 */
import { genresReliable, rankGenres, type GenreRank } from "./genres";
import { wrappedYear, type CityFact, type Dna, type Facts, type WrappedYear } from "./insights";
import { getEntries } from "./selectors";
import { EVENT_TYPE_LABEL, type Artist, type Entry, type EventType, type Genre, type Library, type Photo } from "./types";
import { MONTHS_LONG, yearOf } from "./util";

/** Most photos on the crowd contact sheet; most on the fits lookbook. */
export const CROWD_MAX = 12;
export const FITS_MAX = 9;
/**
 * How many photos make a whole grid, so there are never empty tiles: the contact sheet uses
 * 12, 9, 6, 4 or fewer than 4. The lookbook takes up to 9 and centres a short last row.
 */
export const crowdCount = (n: number) => (n >= 12 ? 12 : n >= 9 ? 9 : n >= 6 ? 6 : n >= 4 ? 4 : n);
export const fitsCount = (n: number) => Math.min(n, FITS_MAX);
/** Fewer Fit Check photos than this and the fits slide is left out. */
export const FITS_MIN = 3;

export interface WrappedPhoto {
  id: string;
  url: string;
  attendanceId: string;
  show: string;
  date: string;
}

export interface LineupArtist {
  artist: Artist;
  /** Shows this year where you saw them. */
  count: number;
  /** Shows up to the end of this year. */
  total: number;
  /** Deezer fan count, for billing size: null when unknown, absent when not looked up. */
  fans?: number | null;
}

export interface GenreSlice {
  genre: Genre;
  /** Sets with this genre. */
  sets: number;
  /** Share of sets with a known genre. */
  share: number;
}

export interface FestivalEdition {
  attendanceId: string;
  name: string;
  brand: string;
  year: number;
  /** You've logged this festival in an earlier year too. */
  repeat: boolean;
}

export interface YearlyWrappedData {
  year: number;
  base: WrappedYear;
  facts: Facts;
  shows: number;
  /** Shows by type, when the year has more than one type. */
  breakdown: { type: EventType; label: string; count: number }[] | null;
  previousShows: number | null;
  /** photos: what the slide shows; total and shows: everything that year; nights: shows among the photos shown. */
  crowd: { photos: WrappedPhoto[]; total: number; shows: number; nights: number } | null;
  fits: { photos: WrappedPhoto[]; total: number; shows: number; nights: number } | null;
  /** This year's artists, by shows attended this year where you saw them; ties alphabetical. */
  lineup: LineupArtist[];
  /** At least one artist seen at two or more shows this year. */
  repeats: boolean;
  newArtists: Artist[];
  /** No entries before this year, so every artist is new to the diary. */
  firstLoggedYear: boolean;
  genres: { slices: GenreSlice[]; others: number; knownSets: number; unknownSets: number; evenness: number } | null;
  /** Top genres by attended sets this year (up to 5, ties alphabetical); null without enough genre data. */
  topGenres: GenreRank[] | null;
  places: { cities: CityFact[]; countries: Facts["countries"]; topCity: CityFact | null } | null;
  festivals: FestivalEdition[];
  months: { counts: number[]; max: number; busiest: number[]; label: string } | null;
  /** photo: your own upload (cover first), else the artist's photo for a single-artist show; photoFrom says which. */
  night: { entry: Entry; rating?: number; liked: boolean; photo?: string; photoFrom?: "upload" | "artist" } | null;
  dna: Dna;
}

const brandOf = (name: string) => name.replace(/\s*(?:'|’)?(?:19|20)\d{2}\s*$/, "").trim() || name.trim();
const listNames = (xs: string[]) => (xs.length <= 1 ? xs.join("") : `${xs.slice(0, -1).join(", ")} and ${xs[xs.length - 1]}`);

/** The lineup with fan counts filled in (by lower-case artist name). */
export function withFans(w: YearlyWrappedData, fans: Map<string, number | null>): YearlyWrappedData {
  if (!fans.size) return w;
  return { ...w, lineup: w.lineup.map((a) => ({ ...a, fans: fans.get(a.artist.name.trim().toLowerCase()) })) };
}

/** Round-robin over shows, so every show gets a photo before any gets a second. Oldest first. */
export function pickPhotos(entries: Entry[], take: (e: Entry) => Photo[], max: number, whole: (n: number) => number = (n) => n): { photos: WrappedPhoto[]; total: number; shows: number; nights: number } {
  const per = entries
    .map((e) => {
      const ps = take(e).filter((p) => !!p.url);
      // The chosen cover leads, then upload order
      const cover = ps.find((p) => p.id === e.attendance.coverPhotoId);
      return { e, ps: cover ? [cover, ...ps.filter((p) => p !== cover)] : ps };
    })
    .filter((x) => x.ps.length)
    .sort((a, b) => a.e.event.startDate.localeCompare(b.e.event.startDate) || a.e.attendance.createdAt.localeCompare(b.e.attendance.createdAt));
  const total = per.reduce((s, x) => s + x.ps.length, 0);
  const picked: { w: WrappedPhoto; show: number; round: number }[] = [];
  for (let round = 0; picked.length < max && per.some((x) => x.ps.length > round); round++) {
    per.forEach((x, show) => {
      const p = x.ps[round];
      if (p && picked.length < max) picked.push({ w: { id: p.id, url: p.url!, attendanceId: x.e.attendance.id, show: x.e.event.name, date: x.e.event.startDate }, show, round });
    });
  }
  // Picks are round by round (one per show first), so trimming to a whole grid drops repeats, not shows
  const kept = picked.slice(0, whole(picked.length));
  // Back in date order, like frames on a roll of film
  kept.sort((a, b) => a.show - b.show || a.round - b.round);
  return { photos: kept.map((p) => p.w), total, shows: per.length, nights: new Set(kept.map((p) => p.w.attendanceId)).size };
}

export function yearlyWrapped(lib: Library, year: number): YearlyWrappedData {
  const base = wrappedYear(lib, year);
  const f = base.facts;
  const entries = f.entries;

  const types = (Object.keys(f.typeCounts) as EventType[]).filter((t) => f.typeCounts[t] > 0).sort((a, b) => f.typeCounts[b] - f.typeCounts[a]);
  const breakdown = types.length >= 2 ? types.map((t) => ({ type: t, label: EVENT_TYPE_LABEL[t], count: f.typeCounts[t] })) : null;

  const crowd = pickPhotos(entries, (e) => e.photos, CROWD_MAX, crowdCount);
  // One look per concert first (the first fit uploaded for it); more only if there are too few concerts
  const fits = pickPhotos(entries, (e) => e.fits, FITS_MAX, fitsCount);

  const lineup: LineupArtist[] = f.artists
    .map((a) => ({ artist: a.artist, count: a.count, total: a.total, first: a.first.event.startDate }))
    .sort((a, b) => b.count - a.count || a.artist.name.localeCompare(b.artist.name, undefined, { sensitivity: "base" }) || a.artist.id.localeCompare(b.artist.id))
    .map(({ artist, count, total }) => ({ artist, count, total }));

  const earlier = getEntries(lib).some((e) => yearOf(e.event.startDate) < year);

  let genres: YearlyWrappedData["genres"] = null;
  if (f.genres.reliable && f.genres.shares.length) {
    const known = f.genres.shares.reduce((s, g) => s + g.count, 0);
    const all = entries.reduce((s, e) => s + e.artists.length, 0);
    const top = f.genres.shares.slice(0, 5);
    genres = {
      slices: top.map((g) => ({ genre: g.genre, sets: g.count, share: g.share })),
      others: f.genres.shares.slice(5).reduce((s, g) => s + g.count, 0),
      knownSets: known,
      unknownSets: Math.max(0, all - known),
      evenness: f.genres.evenness,
    };
  }

  const ranked = rankGenres(entries);
  const topGenres = ranked.top.length && genresReliable(ranked.known, ranked.sets) ? ranked.top : null;

  const places = f.cities.length ? { cities: f.cities, countries: f.countries, topCity: f.cities[0].count >= 2 ? f.cities[0] : null } : null;

  const brandsBefore = new Set(getEntries(lib).filter((e) => e.event.type === "festival" && yearOf(e.event.startDate) < year).map((e) => brandOf(e.event.name).toLowerCase()));
  const festivals: FestivalEdition[] = [...f.festivals]
    .sort((a, b) => a.event.startDate.localeCompare(b.event.startDate))
    .map((e) => ({ attendanceId: e.attendance.id, name: e.event.name, brand: brandOf(e.event.name), year: yearOf(e.event.startDate), repeat: brandsBefore.has(brandOf(e.event.name).toLowerCase()) }));

  let months: YearlyWrappedData["months"] = null;
  if (entries.length) {
    const max = Math.max(...f.monthCounts);
    const busiest = f.monthCounts.map((c, m) => (c === max ? m : -1)).filter((m) => m >= 0);
    months = { counts: f.monthCounts, max, busiest, label: listNames(busiest.map((m) => MONTHS_LONG[m])) };
  }

  // Night of the year: the best-rated show, or one you marked with a heart. Never guessed from counts.
  const rated = f.rated[0];
  const liked = entries.find((e) => e.attendance.liked);
  const nightEntry = rated ?? liked ?? null;
  let night: YearlyWrappedData["night"] = null;
  if (nightEntry) {
    const upload = (nightEntry.photos.find((p) => p.id === nightEntry.attendance.coverPhotoId && p.url) ?? nightEntry.photos.find((p) => p.url))?.url;
    // No upload: the artist's photo, but only for a single-artist show (a festival has no one face)
    const artistPhoto = nightEntry.event.type !== "festival" && nightEntry.artists.length === 1 ? nightEntry.artists[0].imageUrl : undefined;
    night = {
      entry: nightEntry,
      rating: nightEntry.review?.rating,
      liked: !!nightEntry.attendance.liked,
      photo: upload ?? artistPhoto,
      photoFrom: upload ? "upload" : artistPhoto ? "artist" : undefined,
    };
  }

  return {
    year,
    base,
    facts: f,
    shows: f.shows,
    breakdown,
    previousShows: base.previous?.shows ?? null,
    crowd: crowd.photos.length ? crowd : null,
    fits: fits.photos.length >= FITS_MIN ? fits : null,
    lineup,
    repeats: lineup.some((a) => a.count >= 2),
    newArtists: f.newArtists,
    firstLoggedYear: !earlier,
    genres,
    topGenres,
    places,
    festivals,
    months,
    night,
    dna: base.dna,
  };
}
