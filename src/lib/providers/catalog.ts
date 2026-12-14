import { buildCatalogEvents, buildSeedLibrary } from "../seed";
import type { Artist, Library } from "../types";
import type { CatalogEvent, CatalogProvider } from "./types";

const norm = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase();

/**
 * Offline catalogue: the demo world (seeded events) plus a handful of extra
 * events that aren't in anyone's diary yet. No network or API key needed.
 */
export class LocalCatalogProvider implements CatalogProvider {
  readonly name = "Afterset offline catalogue";
  private base = (() => {
    const seed = buildSeedLibrary();
    const extra = buildCatalogEvents();
    return {
      artists: seed.artists,
      venues: seed.venues,
      events: [...seed.events, ...extra.events],
      performances: [...seed.performances, ...extra.performances],
    };
  })();

  async searchEvents(query: string, lib: Library): Promise<CatalogEvent[]> {
    const q = norm(query.trim());
    if (q.length < 2) return [];
    const artists = new Map([...this.base.artists, ...lib.artists].map((a) => [a.id, a]));
    const venues = new Map([...this.base.venues, ...lib.venues].map((v) => [v.id, v]));
    const events = new Map([...this.base.events, ...lib.events].map((e) => [e.id, e]));
    const perfs = [...this.base.performances, ...lib.performances.filter((p) => !this.base.performances.some((b) => b.id === p.id))];

    const out: (CatalogEvent & { score: number })[] = [];
    for (const event of events.values()) {
      const venue = venues.get(event.venueId);
      if (!venue) continue;
      const performances = perfs.filter((p) => p.eventId === event.id);
      const lineup = performances.map((p) => artists.get(p.artistId)).filter((a): a is Artist => !!a);
      const hay = [event.name, event.tour ?? "", venue.name, venue.city, event.startDate.slice(0, 4), ...lineup.map((a) => a.name)].map(norm);
      let score = 0;
      for (const h of hay) {
        if (h.startsWith(q)) score += 3;
        else if (h.includes(q)) score += 1;
      }
      // All words must match, so "fred 2026" works
      const words = q.split(/\s+/);
      if (words.length > 1 && words.every((w) => hay.some((h) => h.includes(w)))) score += 2;
      if (score > 0) out.push({ event, venue, performances, artists: lineup, score });
    }
    return out.sort((a, b) => b.score - a.score || b.event.startDate.localeCompare(a.event.startDate)).slice(0, 12);
  }

  getArtist(id: string, lib: Library): Artist | undefined {
    return lib.artists.find((a) => a.id === id) ?? this.base.artists.find((a) => a.id === id);
  }

  getVenue(id: string, lib: Library) {
    return lib.venues.find((v) => v.id === id) ?? this.base.venues.find((v) => v.id === id);
  }

  /** One event with its lineup, from the user's library or the offline catalogue. */
  getEvent(id: string, lib: Library): CatalogEvent | undefined {
    const event = lib.events.find((e) => e.id === id) ?? this.base.events.find((e) => e.id === id);
    if (!event) return undefined;
    const venue = lib.venues.find((v) => v.id === event.venueId) ?? this.base.venues.find((v) => v.id === event.venueId);
    if (!venue) return undefined;
    const performances = [...lib.performances.filter((p) => p.eventId === id)];
    for (const p of this.base.performances) if (p.eventId === id && !performances.some((x) => x.id === p.id)) performances.push(p);
    const artists = performances.map((p) => lib.artists.find((a) => a.id === p.artistId) ?? this.base.artists.find((a) => a.id === p.artistId)).filter((a): a is Artist => !!a);
    return { event, venue, performances, artists };
  }

  async searchArtists(query: string, lib: Library): Promise<Artist[]> {
    const q = norm(query.trim());
    if (!q) return [];
    const all = new Map([...this.base.artists, ...lib.artists].map((a) => [a.id, a]));
    return [...all.values()]
      .filter((a) => norm(a.name).includes(q))
      .sort((a, b) => Number(norm(b.name).startsWith(q)) - Number(norm(a.name).startsWith(q)))
      .slice(0, 8);
  }
}

/*
 * Example of a future online provider (not enabled; needs no key, but is rate limited):
 *
 * export class MusicBrainzCatalogProvider implements CatalogProvider {
 *   readonly name = "MusicBrainz";
 *   async searchArtists(q: string) {
 *     const r = await fetch(`https://musicbrainz.org/ws/2/artist?query=${encodeURIComponent(q)}&fmt=json`);
 *     const j = await r.json();
 *     return j.artists.map((a: any) => ({ id: `mb-${a.id}`, name: a.name, genre: "Indie Electronic", hue: 0, externalIds: { musicbrainz: a.id } }));
 *   }
 *   async searchEvents() { return []; }
 * }
 */

export const catalog = new LocalCatalogProvider();
