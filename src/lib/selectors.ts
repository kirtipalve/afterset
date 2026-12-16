import type { Artist, Entry, Genre, Library, MusicEvent, Place, Venue } from "./types";

/** Used when an event has neither a venue nor a place, which only very old or broken data can have. */
const NOWHERE: Place = { city: "", country: "", countryCode: "XX", lat: 0, lng: 0 };

/** Older versions saved shows logged without a venue against a made-up venue with this name. */
const PLACEHOLDER_VENUE = "Somewhere special";

/** The event's venue, if it has one that we know about. */
export function eventVenue(idx: LibraryIndex, event: MusicEvent): Venue | undefined {
  return event.venueId ? idx.venue.get(event.venueId) : undefined;
}

/** A real venue, or undefined for the stand-in older versions created when no venue was given. */
const realVenue = (v: Venue | undefined) => (v && v.name !== PLACEHOLDER_VENUE && v.name.trim() ? v : undefined);

/** City and country for an event: from its venue, else its own place. */
export function eventPlace(event: MusicEvent, venue: Venue | undefined): Place {
  if (venue) return { city: venue.city, country: venue.country, countryCode: venue.countryCode, lat: venue.lat, lng: venue.lng };
  return event.place ?? NOWHERE;
}

/** True when a place has real coordinates (not the 0,0 used for unknown cities). */
export const located = (p: { lat: number; lng: number }) => !!(p.lat || p.lng);

/** True when the country is known. */
export const hasCountry = (p: Place) => !!p.countryCode && p.countryCode !== "XX";

export interface LibraryIndex {
  artist: Map<string, Artist>;
  venue: Map<string, Venue>;
  event: Map<string, Library["events"][number]>;
  perf: Map<string, Library["performances"][number]>;
  friend: Map<string, Library["friends"][number]>;
}

const indexCache = new WeakMap<Library, LibraryIndex>();

export function indexLibrary(lib: Library): LibraryIndex {
  const hit = indexCache.get(lib);
  if (hit) return hit;
  const idx: LibraryIndex = {
    artist: new Map(lib.artists.map((a) => [a.id, a])),
    venue: new Map(lib.venues.map((v) => [v.id, v])),
    event: new Map(lib.events.map((e) => [e.id, e])),
    perf: new Map(lib.performances.map((p) => [p.id, p])),
    friend: new Map(lib.friends.map((f) => [f.id, f])),
  };
  indexCache.set(lib, idx);
  return idx;
}

const entryCache = new WeakMap<Library, { attended: Entry[]; planned: Entry[] }>();

function build(lib: Library) {
  const idx = indexLibrary(lib);
  const attended: Entry[] = [];
  const planned: Entry[] = [];
  for (const att of lib.attendances) {
    const event = idx.event.get(att.eventId);
    if (!event) continue;
    const venue = eventVenue(idx, event);
    // An event that names a venue we can't find is incomplete data; skip it as before.
    if (event.venueId && !venue) continue;
    const performances = att.performanceIds.map((id) => idx.perf.get(id)).filter((p): p is NonNullable<typeof p> => !!p);
    const sorted = [...performances].sort((a, b) => Number(!!b.isHeadliner) - Number(!!a.isHeadliner));
    const artists = sorted.map((p) => idx.artist.get(p.artistId)).filter((a): a is Artist => !!a);
    const lineup = lib.performances
      .filter((p) => p.eventId === event.id)
      .map((p) => idx.artist.get(p.artistId))
      .filter((a): a is Artist => !!a);
    const entry: Entry = {
      attendance: att,
      event,
      venue: realVenue(venue),
      place: eventPlace(event, venue),
      performances: sorted,
      artists,
      lineup,
      review: lib.reviews.find((r) => r.attendanceId === att.id),
      photos: lib.photos.filter((p) => p.attendanceId === att.id && p.kind !== "fit"),
      fits: lib.photos.filter((p) => p.attendanceId === att.id && p.kind === "fit"),
      friends: att.friendIds.map((id) => idx.friend.get(id)).filter((f): f is NonNullable<typeof f> => !!f),
    };
    (att.status === "planned" ? planned : attended).push(entry);
  }
  attended.sort((a, b) => b.event.startDate.localeCompare(a.event.startDate));
  planned.sort((a, b) => a.event.startDate.localeCompare(b.event.startDate));
  const res = { attended, planned };
  entryCache.set(lib, res);
  return res;
}

/** Attended entries, newest first. */
export function getEntries(lib: Library): Entry[] {
  return (entryCache.get(lib) ?? build(lib)).attended;
}

/** Planned entries, soonest first. */
export function getPlanned(lib: Library): Entry[] {
  return (entryCache.get(lib) ?? build(lib)).planned;
}

export function getEntry(lib: Library, attendanceId: string): Entry | undefined {
  const all = entryCache.get(lib) ?? build(lib);
  return all.attended.find((e) => e.attendance.id === attendanceId) ?? all.planned.find((e) => e.attendance.id === attendanceId);
}

export function entryGenres(e: Entry): Genre[] {
  return [...new Set(e.artists.map((a) => a.genre))];
}

export interface CollectedArtist {
  artist: Artist;
  count: number;
  first: Entry;
  last: Entry;
  entries: Entry[]; // newest first
  avgRating?: number;
}

export function getCollection(lib: Library): CollectedArtist[] {
  const map = new Map<string, Entry[]>();
  for (const e of getEntries(lib)) {
    for (const a of e.artists) {
      const list = map.get(a.id) ?? [];
      if (!list.includes(e)) list.push(e);
      map.set(a.id, list);
    }
  }
  const idx = indexLibrary(lib);
  const out: CollectedArtist[] = [];
  for (const [id, entries] of map) {
    const artist = idx.artist.get(id)!;
    const rated = entries.map((e) => e.review?.rating).filter((r): r is number => typeof r === "number");
    out.push({
      artist,
      count: entries.length,
      last: entries[0],
      first: entries[entries.length - 1],
      entries,
      avgRating: rated.length ? rated.reduce((s, r) => s + r, 0) / rated.length : undefined,
    });
  }
  return out.sort((a, b) => b.count - a.count || b.last.event.startDate.localeCompare(a.last.event.startDate));
}
