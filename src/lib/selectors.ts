import type { Artist, Entry, Genre, Library, Venue } from "./types";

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
    const venue = idx.venue.get(event.venueId);
    if (!venue) continue;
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
      venue,
      performances: sorted,
      artists,
      lineup,
      review: lib.reviews.find((r) => r.attendanceId === att.id),
      photos: lib.photos.filter((p) => p.attendanceId === att.id),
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
