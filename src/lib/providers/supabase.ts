import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { LIBRARY_VERSION } from "../seed";
import type { Artist, Attendance, GenreSource, Library, MusicEvent, Photo, Place, ShowList, Venue } from "../types";
import type { LibraryProvider } from "./types";

const URL = process.env.NEXT_PUBLIC_SUPABASE_URL;
const KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

/**
 * Demo-only switch, set per deployment. Normally the sign-in page offers both Google and
 * "Try the demo" (a sample diary kept in the browser). NEXT_PUBLIC_DEMO_MODE=1 makes the
 * site demo-only: Supabase is never used, even when keys are set.
 * NEXT_PUBLIC_ values are fixed at build time: redeploy after changing it.
 */
export const DEMO_MODE = ["1", "true"].includes((process.env.NEXT_PUBLIC_DEMO_MODE ?? "").trim().toLowerCase());

export const supabaseConfigured = !DEMO_MODE && Boolean(URL && KEY);

let client: SupabaseClient | null = null;
export function getSupabase(): SupabaseClient | null {
  if (!supabaseConfigured) return null;
  if (!client) client = createClient(URL!, KEY!);
  return client;
}

type Row = Record<string, unknown>;

/**
 * Stand-in venues for databases that haven't run supabase/migrations/20261214_optional_venue.sql:
 * there events.venue_id is still required, so a city-only show points at a "city-…" venue row
 * that holds just the city. These rows are read back as a show without a venue.
 */
const CITY_VENUE = "city-";
const cityVenueId = (p: Place) => `${CITY_VENUE}${p.countryCode.toLowerCase()}-${p.city.trim().toLowerCase().replace(/[^\p{L}\p{N}]+/gu, "-")}`;

/** Postgres/PostgREST errors that mean the optional-venue migration hasn't run. */
/** Genre lookup fields from an artist row; absent on databases without the genre columns. */
const genreFrom = (a: Row): Partial<Artist> => ({
  ...(Array.isArray(a.genre_tags) && a.genre_tags.length ? { genreTags: a.genre_tags as string[] } : {}),
  ...(a.genre_source ? { genreSource: a.genre_source as GenreSource } : {}),
  ...(a.genre_checked_at ? { genreCheckedAt: a.genre_checked_at as string } : {}),
});
const needsMigration = (message: string) => /venue_id|country_code|column .*events|could not find the '(city|country|country_code|lat|lng)' column/i.test(message);

function must<T>(res: { data: T | null; error: { message: string } | null }): T {
  if (res.error) throw new Error(res.error.message);
  return res.data as T;
}

/**
 * Supabase persistence. Loads the signed-in user's rows into a `Library` and
 * saves by upserting every row and deleting rows the user removed.
 */
export class SupabaseLibraryProvider implements LibraryProvider {
  readonly kind = "supabase" as const;
  private known = { attendances: new Set<string>(), photos: new Set<string>(), bucket: new Set<string>(), friends: new Set<string>(), reviews: new Set<string>(), lists: new Set<string>() };
  private running: Promise<void> | null = null;
  /**
   * Events and artists as last loaded or saved. Catalogue rows are only added when missing, so
   * edits to existing ones (an entry's date, an artist's photo) are written as updates. Row-level
   * security lets those updates change only rows this person created; others are left alone.
   */
  private saved = { events: new Map<string, string>(), artists: new Map<string, string>() };
  private remember(lib: Library) {
    this.saved = {
      events: new Map(lib.events.map((e) => [e.id, JSON.stringify(e)])),
      artists: new Map(lib.artists.map((a) => [a.id, JSON.stringify(a)])),
    };
  }
  /** data: URL → Storage URL, so images from local mode are uploaded once. */
  private uploaded = new Map<string, string>();
  private pending: Library | null = null;
  /** False once a write shows the database predates optional venues. */
  private optionalVenues = true;
  /** False once a write shows the database predates stored genre lookups (20261217_artist_genres.sql). */
  private genreColumns = true;

  constructor(
    private sb: SupabaseClient,
    private userId: string,
  ) {}

  async load(): Promise<Library | null> {
    const profile = must(await this.sb.from("profiles").select("*").eq("id", this.userId).maybeSingle()) as Row | null;
    if (!profile) return null;
    const lib = await this.loadFor(profile, true);
    this.remember(lib);
    return lib;
  }

  async loadPublic(username: string): Promise<Library | null> {
    const profile = must(await this.sb.from("profiles").select("*").eq("username", username).maybeSingle()) as Row | null;
    if (!profile) return null;
    return this.loadFor(profile, false);
  }

  private async loadFor(profile: Row, track: boolean): Promise<Library> {
    const uid = profile.id as string;
    const atts = must(await this.sb.from("attendances").select("*").eq("user_id", uid)) as Row[];
    const attIds = atts.map((a) => a.id as string);
    const eventIds = [...new Set(atts.map((a) => a.event_id as string))];
    const byIds = (table: string, col: string, ids: string[]) => (ids.length ? this.sb.from(table).select("*").in(col, ids).then(must) : Promise.resolve([]));
    const [ap, af, reviews, photos, friends, bucket, events, perfs, lists] = (await Promise.all([
      byIds("attendance_performances", "attendance_id", attIds),
      byIds("attendance_friends", "attendance_id", attIds),
      byIds("reviews", "attendance_id", attIds),
      byIds("photos", "attendance_id", attIds),
      this.sb.from("friends").select("*").eq("user_id", uid).then(must),
      this.sb.from("bucket_list").select("*").eq("user_id", uid).then(must),
      byIds("events", "id", eventIds),
      byIds("performances", "event_id", eventIds),
      this.sb.from("lists").select("*").eq("user_id", uid).order("updated_at", { ascending: false }).then(must),
    ])) as Row[][];
    const venueIds = [...new Set(events.map((e) => e.venue_id as string | null).filter((id): id is string => !!id))];
    const artistIds = [...new Set([...perfs.map((p) => p.artist_id as string), ...bucket.map((b) => b.artist_id as string)])];
    const [venues, artists] = (await Promise.all([byIds("venues", "id", venueIds), byIds("artists", "id", artistIds)])) as Row[][];

    const allVenues: Venue[] = venues.map((v) => ({ id: v.id as string, name: v.name as string, city: v.city as string, country: v.country as string, countryCode: v.country_code as string, lat: v.lat as number, lng: v.lng as number, capacity: (v.capacity as number) ?? undefined }));
    const venueById = new Map(allVenues.map((v) => [v.id, v]));

    if (track) {
      this.known.attendances = new Set(attIds);
      this.known.photos = new Set(photos.map((p) => p.id as string));
      this.known.bucket = new Set(bucket.map((b) => b.id as string));
      this.known.friends = new Set(friends.map((f) => f.id as string));
      this.known.reviews = new Set(reviews.map((r) => r.id as string));
      this.known.lists = new Set(lists.map((l) => l.id as string));
    }

    return {
      version: LIBRARY_VERSION,
      user: {
        id: uid,
        username: profile.username as string,
        displayName: profile.display_name as string,
        bio: profile.bio as string,
        avatarUrl: (profile.avatar_url as string) ?? undefined,
        homeCity: profile.home_city as string,
        pronouns: (profile.pronouns as string) ?? undefined,
        joinedAt: (profile.created_at as string).slice(0, 10),
        isPublic: profile.is_public as boolean,
        onboarded: profile.onboarded as boolean,
      },
      artists: artists.map((a) => ({ id: a.id as string, name: a.name as string, genre: a.genre as never, subgenres: a.subgenres as string[], origin: a.origin as string, imageUrl: (a.image_url as string) ?? undefined, hue: a.hue as number, externalIds: a.external_ids as never, ...genreFrom(a) })),
      venues: allVenues.filter((v) => !v.id.startsWith(CITY_VENUE)),
      events: events.map((e): MusicEvent => {
        const venueId = (e.venue_id as string | null) ?? undefined;
        const stand = venueId?.startsWith(CITY_VENUE) ? venueById.get(venueId) : undefined;
        const own: Place | undefined = e.city ? { city: e.city as string, country: (e.country as string) ?? "", countryCode: (e.country_code as string) ?? "XX", lat: (e.lat as number) ?? 0, lng: (e.lng as number) ?? 0 } : undefined;
        const place = own ?? (stand ? { city: stand.city, country: stand.country, countryCode: stand.countryCode, lat: stand.lat, lng: stand.lng } : undefined);
        return {
          id: e.id as string,
          name: e.name as string,
          type: e.type as never,
          ...(venueId && !stand ? { venueId } : {}),
          ...(place && (!venueId || stand) ? { place } : {}),
          startDate: e.start_date as string,
          endDate: (e.end_date as string) ?? undefined,
          tour: (e.tour as string) ?? undefined,
          imageUrl: (e.image_url as string) ?? undefined,
          hue: e.hue as number,
          source: e.source as never,
        };
      }),
      performances: perfs.map((p) => ({ id: p.id as string, eventId: p.event_id as string, artistId: p.artist_id as string, day: (p.day as number) ?? undefined, stage: (p.stage as string) ?? undefined, startTime: (p.start_time as string) ?? undefined, isHeadliner: p.is_headliner as boolean })),
      attendances: atts.map(
        (a): Attendance => ({
          id: a.id as string,
          userId: uid,
          eventId: a.event_id as string,
          status: a.status as Attendance["status"],
          ticket: (a.ticket as Attendance["ticket"]) ?? undefined,
          createdAt: a.created_at as string,
          performanceIds: ap.filter((x) => x.attendance_id === a.id).map((x) => x.performance_id as string),
          friendIds: af.filter((x) => x.attendance_id === a.id).map((x) => x.friend_id as string),
          liked: (a.liked as boolean) || undefined,
          tags: (a.tags as string[])?.length ? (a.tags as string[]) : undefined,
          sets: a.set_notes && Object.keys(a.set_notes as object).length ? (a.set_notes as Attendance["sets"]) : undefined,
          coverPhotoId: (a.cover_photo_id as string) ?? undefined,
        }),
      ),
      reviews: reviews.map((r) => ({ id: r.id as string, attendanceId: r.attendance_id as string, rating: r.rating == null ? undefined : Number(r.rating), body: (r.body as string) ?? undefined, favouriteMoment: (r.favourite_moment as string) ?? undefined, favouriteSong: (r.favourite_song as string) ?? undefined, createdAt: r.created_at as string })),
      photos: photos.map((p) => ({ id: p.id as string, attendanceId: p.attendance_id as string, url: (p.url as string) ?? undefined, artSeed: (p.art_seed as number) ?? undefined, caption: (p.caption as string) ?? undefined, ...(p.kind === "fit" ? { kind: "fit" as const } : {}) })),
      friends: friends.map((f) => ({ id: f.id as string, name: f.name as string, handle: (f.handle as string) ?? undefined, hue: f.hue as number })),
      bucketList: bucket.map((b) => ({ id: b.id as string, artistId: b.artist_id as string, note: (b.note as string) ?? undefined, priority: b.priority as 1 | 2 | 3, addedAt: b.added_at as string })),
      favourites: (profile.favourites as string[]) ?? [],
      lists: lists.map((l) => ({ id: l.id as string, slug: l.slug as string, title: l.title as string, description: (l.description as string) ?? undefined, ranked: l.ranked as boolean, isPublic: l.is_public as boolean, items: (l.items as ShowList["items"]) ?? [], createdAt: l.created_at as string, updatedAt: l.updated_at as string })),
    };
  }

  /** Saves one at a time. If saves pile up, only the latest library is written next. */
  async save(lib: Library): Promise<void> {
    this.pending = lib;
    if (this.running) return this.running;
    this.running = (async () => {
      try {
        while (this.pending) {
          const next = this.pending;
          this.pending = null;
          await this.write(next);
        }
      } finally {
        this.running = null;
      }
    })();
    return this.running;
  }

  private async hosted(url: string | undefined, path: string): Promise<string | null> {
    if (!url) return null;
    if (!url.startsWith("data:")) return url;
    const hit = this.uploaded.get(url);
    if (hit) return hit;
    const out = await this.storePhoto(url, path);
    this.uploaded.set(url, out);
    return out;
  }

  private async write(lib: Library): Promise<void> {
    const sb = this.sb;
    const avatar = await this.hosted(lib.user.avatarUrl, "avatar");
    const photoUrls = new Map<string, string | null>();
    for (const p of lib.photos) photoUrls.set(p.id, await this.hosted(p.url, p.id));
    const uid = this.userId;
    const up = async (table: string, rows: Row[], onConflict?: string) => {
      if (!rows.length) return;
      must(await sb.from(table).upsert(rows, onConflict ? { onConflict } : undefined));
    };
    // Shared catalogue rows: add if missing, never overwrite someone else's
    const add = async (table: string, rows: Row[]) => {
      if (!rows.length) return;
      must(await sb.from(table).upsert(rows, { ignoreDuplicates: true }));
    };
    const del = async (table: string, ids: string[]) => {
      if (ids.length) must(await sb.from(table).delete().in("id", ids));
    };

    await up("profiles", [{ id: uid, username: lib.user.username, display_name: lib.user.displayName, bio: lib.user.bio, avatar_url: avatar, home_city: lib.user.homeCity, pronouns: lib.user.pronouns ?? null, favourites: lib.favourites, is_public: lib.user.isPublic !== false, onboarded: !!lib.user.onboarded }]);
    await this.withGenres((g) => add("artists", lib.artists.map((a) => ({ id: a.id, name: a.name, genre: a.genre, subgenres: a.subgenres ?? [], origin: a.origin ?? null, image_url: a.imageUrl ?? null, hue: a.hue, external_ids: a.externalIds ?? {}, ...g(a) }))));
    await add("venues", lib.venues.map((v) => ({ id: v.id, name: v.name, city: v.city, country: v.country, country_code: v.countryCode, lat: v.lat, lng: v.lng, capacity: v.capacity ?? null })));
    await this.writeEvents(lib.events, add);
    // Edits to events and artists that already existed
    const changed = <T extends { id: string }>(rows: T[], saved: Map<string, string>) => rows.filter((r) => saved.has(r.id) && saved.get(r.id) !== JSON.stringify(r));
    for (const e of changed(lib.events, this.saved.events)) {
      const row: Row = { name: e.name, type: e.type, start_date: e.startDate, end_date: e.endDate ?? null, tour: e.tour ?? null, image_url: e.imageUrl ?? null };
      if (!e.venueId && e.place && this.optionalVenues) Object.assign(row, { city: e.place.city, country: e.place.country, country_code: e.place.countryCode, lat: e.place.lat, lng: e.place.lng });
      must(await sb.from("events").update(row).eq("id", e.id));
    }
    for (const a of changed(lib.artists, this.saved.artists)) {
      // Shared rows: RLS makes this a no-op for artists someone else added
      await this.withGenres(async (g) => must(await sb.from("artists").update({ image_url: a.imageUrl ?? null, external_ids: a.externalIds ?? {}, genre: a.genre, ...g(a) }).eq("id", a.id)));
    }
    await add("performances", lib.performances.map((p) => ({ id: p.id, event_id: p.eventId, artist_id: p.artistId, day: p.day ?? null, stage: p.stage ?? null, start_time: p.startTime ?? null, is_headliner: !!p.isHeadliner })));
    await up("friends", lib.friends.map((f) => ({ id: f.id, user_id: uid, name: f.name, handle: f.handle ?? null, hue: f.hue })));
    await up("attendances", lib.attendances.map((a) => ({ id: a.id, user_id: uid, event_id: a.eventId, status: a.status, ticket: a.ticket ?? null, created_at: a.createdAt, liked: !!a.liked, tags: a.tags ?? [], set_notes: a.sets ?? {}, cover_photo_id: a.coverPhotoId ?? null })));

    // Replace the join rows for each attendance
    const attIds = lib.attendances.map((a) => a.id);
    if (attIds.length) {
      must(await sb.from("attendance_performances").delete().in("attendance_id", attIds));
      must(await sb.from("attendance_friends").delete().in("attendance_id", attIds));
    }
    await up("attendance_performances", lib.attendances.flatMap((a) => a.performanceIds.map((pid) => ({ attendance_id: a.id, performance_id: pid }))));
    await up("attendance_friends", lib.attendances.flatMap((a) => a.friendIds.map((fid) => ({ attendance_id: a.id, friend_id: fid }))));
    await up("reviews", lib.reviews.map((r) => ({ id: r.id, attendance_id: r.attendanceId, rating: r.rating ?? null, body: r.body ?? null, favourite_moment: r.favouriteMoment ?? null, favourite_song: r.favouriteSong ?? null, created_at: r.createdAt })));
    // Fit Check photos need the photos.kind column (20261216_fit_check.sql). Without fits, rows are
    // written without it, so a database that hasn't run that migration keeps working.
    const photoRow = (p: Photo) => ({ id: p.id, attendance_id: p.attendanceId, url: photoUrls.get(p.id) ?? null, art_seed: p.artSeed ?? null, caption: p.caption ?? null });
    let fitsUnsaved = false;
    if (lib.photos.some((p) => p.kind === "fit")) {
      try {
        await up("photos", lib.photos.map((p) => ({ ...photoRow(p), kind: p.kind ?? null })));
      } catch (err) {
        if (!/kind/i.test(String((err as Error).message))) throw err;
        fitsUnsaved = true;
        await up("photos", lib.photos.filter((p) => p.kind !== "fit").map(photoRow));
      }
    } else await up("photos", lib.photos.map(photoRow));
    await up("lists", lib.lists.map((l) => ({ id: l.id, user_id: uid, slug: l.slug, title: l.title, description: l.description ?? null, ranked: l.ranked, is_public: l.isPublic, items: l.items, created_at: l.createdAt, updated_at: l.updatedAt })));
    await up("bucket_list", lib.bucketList.map((b) => ({ id: b.id, user_id: uid, artist_id: b.artistId, note: b.note ?? null, priority: b.priority, added_at: b.addedAt.slice(0, 10) })));

    // Delete rows that were removed locally
    const gone = (known: Set<string>, now: string[]) => [...known].filter((id) => !now.includes(id));
    await del("photos", gone(this.known.photos, lib.photos.map((p) => p.id)));
    await del("reviews", gone(this.known.reviews, lib.reviews.map((r) => r.id)));
    await del("attendances", gone(this.known.attendances, attIds));
    await del("bucket_list", gone(this.known.bucket, lib.bucketList.map((b) => b.id)));
    await del("friends", gone(this.known.friends, lib.friends.map((f) => f.id)));
    await del("lists", gone(this.known.lists, lib.lists.map((l) => l.id)));
    this.remember(lib);
    this.known = {
      attendances: new Set(attIds),
      photos: new Set(lib.photos.map((p) => p.id)),
      bucket: new Set(lib.bucketList.map((b) => b.id)),
      friends: new Set(lib.friends.map((f) => f.id)),
      reviews: new Set(lib.reviews.map((r) => r.id)),
      lists: new Set(lib.lists.map((l) => l.id)),
    };
    if (fitsUnsaved) throw new Error("Fit Check photos can’t be saved until the database is updated (supabase/migrations/20261216_fit_check.sql).");
  }

  /**
   * Runs an artist write with the genre lookup columns, or without them on a database from
   * before 20261217_artist_genres.sql (the genre itself is still saved; the lookup is cached in
   * the browser instead).
   */
  private async withGenres(write: (g: (a: Artist) => Row) => Promise<unknown>) {
    const cols = (a: Artist): Row => ({ genre_tags: a.genreTags ?? [], genre_source: a.genreSource ?? null, genre_checked_at: a.genreCheckedAt ?? null });
    if (this.genreColumns) {
      try {
        await write(cols);
        return;
      } catch (err) {
        if (!/genre_(tags|source|checked_at)/i.test(String((err as Error).message))) throw err;
        this.genreColumns = false;
      }
    }
    await write(() => ({}));
  }

  /** Writes events, with a fallback for databases from before venues were optional. */
  private async writeEvents(events: MusicEvent[], add: (table: string, rows: Row[]) => Promise<void>) {
    const base = (e: MusicEvent) => ({ id: e.id, name: e.name, type: e.type, start_date: e.startDate, end_date: e.endDate ?? null, tour: e.tour ?? null, image_url: e.imageUrl ?? null, hue: e.hue, source: e.source });
    const venueless = events.filter((e) => !e.venueId);
    if (this.optionalVenues) {
      try {
        // Venue events are written without the new columns, so they work on any schema.
        await add("events", events.filter((e) => e.venueId).map((e) => ({ ...base(e), venue_id: e.venueId })));
        const p = (e: MusicEvent) => e.place;
        await add("events", venueless.map((e) => ({ ...base(e), venue_id: null, city: p(e)?.city ?? "", country: p(e)?.country ?? "", country_code: p(e)?.countryCode ?? "XX", lat: p(e)?.lat ?? 0, lng: p(e)?.lng ?? 0 })));
        return;
      } catch (err) {
        if (!venueless.length || !needsMigration(String((err as Error).message))) throw err;
        this.optionalVenues = false;
      }
    }
    // Older schema: point city-only shows at a stand-in venue row holding the city.
    const places = new Map(venueless.map((e) => [e.id, e.place ?? { city: "", country: "", countryCode: "XX", lat: 0, lng: 0 }]));
    const stands = new Map([...places.values()].map((p) => [cityVenueId(p), p]));
    await add("venues", [...stands].map(([id, p]) => ({ id, name: "", city: p.city, country: p.country, country_code: p.countryCode, lat: p.lat, lng: p.lng, capacity: null })));
    await add("events", venueless.map((e) => ({ ...base(e), venue_id: cityVenueId(places.get(e.id)!) })));
  }

  async storePhoto(dataUrl: string, path: string): Promise<string> {
    if (!dataUrl.startsWith("data:")) return dataUrl;
    const blob = await (await fetch(dataUrl)).blob();
    const key = `${this.userId}/${path}.jpg`;
    must(await this.sb.storage.from("photos").upload(key, blob, { upsert: true, contentType: blob.type }));
    return this.sb.storage.from("photos").getPublicUrl(key).data.publicUrl;
  }
}

/** Reads a public profile without signing in. */
export async function loadPublicProfile(username: string): Promise<Library | null> {
  const sb = getSupabase();
  if (!sb) return null;
  return new SupabaseLibraryProvider(sb, "anonymous").loadPublic(username);
}

/** Whether a username is free (private profiles included). Null when Supabase isn't set up or the check failed. */
export async function usernameAvailable(name: string): Promise<boolean | null> {
  const sb = getSupabase();
  if (!sb) return null;
  const { data, error } = await sb.rpc("username_available", { name });
  return error ? null : Boolean(data);
}
