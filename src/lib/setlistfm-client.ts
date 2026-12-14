import type { CatalogEvent } from "./providers/types";
import type { SfmShow, ShowQuery } from "./server/setlistfm";
import type { Artist, Library, Performance, Venue } from "./types";
import { hashHue } from "./util";

export type { SfmShow, ShowQuery };

export async function searchSetlistFm(q: string, signal?: AbortSignal): Promise<{ shows: SfmShow[]; interpreted?: ShowQuery; error?: string; configured: boolean }> {
  const res = await fetch(`/api/setlistfm/search?q=${encodeURIComponent(q)}`, { signal });
  return res.json();
}

export async function fetchLineup(show: SfmShow): Promise<SfmShow | null> {
  const res = await fetch(`/api/setlistfm/lineup?venueId=${encodeURIComponent(show.venue.id)}&date=${show.sfmDate}`);
  if (!res.ok) return null;
  return (await res.json()).show ?? null;
}

/** A default name for a show: the artist, a short bill, or venue + year for a festival-sized lineup. */
function showName(artists: Artist[], venue: Venue, date: string) {
  if (artists.length === 1) return artists[0].name;
  if (artists.length === 2) return `${artists[0].name} & ${artists[1].name}`;
  if (artists.length <= 4) return `${artists[0].name} + ${artists.length - 1} more`;
  return `${venue.name} ${date.slice(0, 4)}`;
}

/** Turns a setlist.fm show into the shape the store logs. Artists already in the library are reused. */
export function sfmToCatalogEvent(show: SfmShow, lib: Library, leadName?: string): CatalogEvent {
  const venueId = `sfm-v-${show.venue.id}`;
  const venue: Venue = lib.venues.find((v) => v.id === venueId) ?? { ...show.venue, id: venueId };
  const ordered = [...show.artists].sort((a, b) => Number(b.name === leadName) - Number(a.name === leadName));
  const artists: Artist[] = ordered.map(
    (a) =>
      lib.artists.find((x) => x.externalIds?.musicbrainz === a.mbid || x.name.toLowerCase() === a.name.toLowerCase()) ?? {
        id: `mb-${a.mbid}`,
        name: a.name,
        genre: "Other",
        hue: hashHue(a.name),
        externalIds: { musicbrainz: a.mbid },
      },
  );
  const eventId = `sfm-${show.id}`;
  const existing = lib.events.find((e) => e.id === eventId);
  const festival = artists.length >= 5;
  const event = existing ?? {
    id: eventId,
    name: showName(artists, venue, show.date),
    type: festival ? ("festival" as const) : ("concert" as const),
    venueId,
    startDate: show.date,
    tour: show.tour,
    hue: hashHue(eventId),
    source: "catalog" as const,
  };
  const performances: Performance[] = artists.map((a, i) => ({ id: `p-${eventId}-${a.id}`, eventId, artistId: a.id, isHeadliner: i === 0 || !festival }));
  return { event, venue, performances, artists };
}
