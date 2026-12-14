import type { Artist, Library, MusicEvent, Performance, Place, Venue } from "../types";

/**
 * Where a user's library lives. The app always works on a whole in-memory
 * `Library` and hands it back to a provider to save.
 */
export interface LibraryProvider {
  readonly kind: "local" | "supabase";
  load(): Promise<Library | null>;
  save(lib: Library): Promise<void>;
  /** Saves an image and returns a URL to show it. Local mode returns the data URL unchanged. */
  storePhoto(dataUrl: string, path: string): Promise<string>;
  /** Loads someone else's public profile. Only Supabase supports this. */
  loadPublic?(username: string): Promise<Library | null>;
}

/** An event from a catalogue, with everything needed to log it. */
export interface CatalogEvent {
  event: MusicEvent;
  venue?: Venue;
  place: Place;
  performances: Performance[];
  artists: Artist[];
}

/**
 * Search over known events and artists. The built-in implementation is offline.
 * Future implementations could wrap setlist.fm, MusicBrainz, Songkick or
 * Bandsintown and return results in this same shape.
 */
export interface CatalogProvider {
  readonly name: string;
  searchEvents(query: string, lib: Library): Promise<CatalogEvent[]>;
  searchArtists(query: string, lib: Library): Promise<Artist[]>;
}
