"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { applyGenre, correctGenre, GENRE_RETRY_DAYS, needsGenre, type GenreResult } from "./genres";
import { resolvePlace } from "./geo";
import { LocalLibraryProvider } from "./providers/local";
import { getSupabase, SupabaseLibraryProvider, supabaseConfigured } from "./providers/supabase";
import type { CatalogEvent, LibraryProvider } from "./providers/types";
import { buildSeedLibrary, emptyLibrary } from "./seed";
import { getEntries, getPlanned } from "./selectors";
import type { Artist, Attendance, AttendanceStatus, BucketListItem, EventType, Friend, Genre, Library, MusicEvent, Review, SetNote, ShowList, Venue } from "./types";
import { hashHue, slugify, todayISO, uid } from "./util";

export interface LogInput {
  status: AttendanceStatus;
  catalogEvent?: CatalogEvent;
  manual?: {
    /** The festival's name, or the artist's for a single show. */
    name: string;
    type: EventType;
    date: string;
    endDate?: string;
    /** Optional. Without it the show is stored with just its city. */
    venueName?: string;
    city: string;
    /** Artists seen. Optional for festivals. */
    artists: ArtistPick[];
    genre?: Genre;
  };
  /** For catalogue events: which artists on the lineup the user saw. */
  seenArtistIds?: string[];
  rating?: number;
  body?: string;
  liked?: boolean;
  tags?: string[];
  sets?: Record<string, SetNote>; // keyed by artist name, lower case
  ticket?: { price?: string; section?: string };
  favouriteSong?: string;
  favouriteMoment?: string;
  friendIds: string[];
  newFriendNames: string[];
  photos: string[];
  /** Fit Check outfit photos (at most MAX_FITS). Optional. */
  fits?: string[];
}

/** Fit Check: outfit photos per show. */
export const MAX_FITS = 3;

/** An artist chosen in the log form: typed by hand, or picked from search. */
export interface ArtistPick {
  name: string;
  /** Library artist id, when picked from the person's own artists. */
  id?: string;
  spotifyId?: string;
  imageUrl?: string;
}

export interface Toast {
  id: string;
  message: string;
  detail?: string;
  tone?: "ok" | "error";
}

/** Set while someone is using the sample diary instead of an account (or in local-only mode). */
const SESSION_KEY = "afterset:session";

interface StoreValue {
  lib: Library;
  ready: boolean;
  mode: "demo" | "cloud";
  cloudAvailable: boolean;
  sessionEmail: string | null;
  saveError: string | null;
  toasts: Toast[];
  toast: (message: string, tone?: Toast["tone"], detail?: string) => void;
  dismissToast: (id: string) => void;
  signedIn: boolean;
  /** Google sign-in (or, with no Supabase, a local session). */
  signIn: () => Promise<void>;
  /** Google's own sign-in button: hands its ID token straight to Supabase (no redirect through supabase.co). */
  signInWithGoogleToken: (idToken: string, nonce: string) => Promise<void>;
  /** Open the sample diary, saved only in this browser. */
  tryDemo: () => void;
  /** Signed in to the sample diary rather than an account. */
  demo: boolean;
  logExperience: (input: LogInput) => Promise<string>;
  updateReview: (attendanceId: string, patch: Partial<Omit<Review, "id" | "attendanceId">>) => void;
  updateAttendance: (attendanceId: string, patch: Partial<Pick<Attendance, "friendIds" | "performanceIds" | "status" | "ticket" | "liked" | "tags" | "sets" | "coverPhotoId">>) => void;
  /** Moves a show to another date. A multi-day event keeps its length. */
  setEventDate: (eventId: string, startDate: string) => void;
  /** A genre correction: kept from now on, never replaced by a lookup. */
  setArtistGenre: (artistId: string, genre: Genre) => void;
  setFriendsByName: (attendanceId: string, names: string[]) => void;
  saveList: (list: Partial<ShowList> & { title: string }) => ShowList;
  deleteList: (id: string) => void;
  addToList: (listId: string, attendanceId: string) => void;
  deleteAttendance: (attendanceId: string) => void;
  /** Adds show photos, or Fit Check photos with kind "fit" (never more than MAX_FITS per show). */
  addPhotos: (attendanceId: string, dataUrls: string[], kind?: "fit") => Promise<void>;
  /** Swaps a photo's image, keeping its place, kind and cover choice. */
  replacePhoto: (photoId: string, dataUrl: string) => Promise<void>;
  removePhoto: (photoId: string) => void;
  toggleFavourite: (attendanceId: string) => void;
  toggleBucket: (artistId: string) => void;
  addBucketArtist: (name: string, genre?: Genre) => void;
  updateBucket: (id: string, patch: Partial<Pick<BucketListItem, "note" | "priority">>) => void;
  updateProfile: (patch: Partial<Library["user"]>) => void;
  addFriend: (name: string) => Friend;
  resetDemo: () => void;
  startFresh: () => void;
  importLibrary: (lib: Library) => void;
  signOut: () => Promise<void>;
}

const StoreContext = createContext<StoreValue | null>(null);

/** Genre for new artists until it's looked up: Unknown keeps them out of genre stats rather than guessing. */
const GENERIC_GENRE: Genre = "Unknown";

export function StoreProvider({ children }: { children: ReactNode }) {
  // The first render uses the fixed seed, so server and client HTML match. Saved data is loaded after mount.
  const [lib, setLib] = useState<Library>(() => buildSeedLibrary());
  const [ready, setReady] = useState(false);
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [sessionEmail, setSessionEmail] = useState<string | null>(null);
  const [signedIn, setSignedIn] = useState(false);
  const providerRef = useRef<LibraryProvider>(new LocalLibraryProvider());
  const [mode, setMode] = useState<"demo" | "cloud">("demo");
  const dirty = useRef(false);
  const libRef = useRef(lib);
  libRef.current = lib;

  const toast = useCallback((message: string, tone: Toast["tone"] = "ok", detail?: string) => {
    const id = uid("t");
    setToasts((t) => [...t.slice(-2), { id, message, tone, detail }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 3600);
  }, []);

  // Load the library (local first, then switch to Supabase if a session exists)
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const local = await providerRef.current.load();
      if (!cancelled && local) setLib(local);
      // A demo session never touches Supabase, even where accounts are available
      const demoSession = window.localStorage.getItem(SESSION_KEY) === "1";
      if (!cancelled && (!supabaseConfigured || demoSession)) setSignedIn(demoSession);
      const sb = demoSession ? null : getSupabase();
      if (sb) {
        const { data } = await sb.auth.getSession();
        const user = data.session?.user;
        if (user && !cancelled) {
          const cloud = new SupabaseLibraryProvider(sb, user.id);
          providerRef.current = cloud;
          setMode("cloud");
          setSignedIn(true);
          setSessionEmail(user.email ?? null);
          try {
            const remote = await cloud.load();
            if (remote) setLib(remote);
            else {
              // First sign-in: always an empty diary (never the sample or anything else in this browser),
              // with a placeholder username that can't clash, and Google's name and photo.
              const base = emptyLibrary();
              const meta = (user.user_metadata ?? {}) as Record<string, string | undefined>;
              const mine: Library = {
                ...base,
                user: {
                  ...base.user,
                  id: user.id,
                  username: `user_${user.id.replace(/-/g, "").slice(0, 10)}`,
                  displayName: meta.full_name ?? meta.name ?? (user.email ?? "").split("@")[0],
                  avatarUrl: meta.avatar_url ?? meta.picture ?? base.user.avatarUrl,
                  bio: "",
                  isPublic: true,
                  onboarded: false,
                  joinedAt: todayISO(),
                },
                attendances: base.attendances.map((a) => ({ ...a, userId: user.id })),
              };
              // Nothing is saved until Welcome is finished
              setLib(mine);
            }
          } catch (e) {
            setSaveError((e as Error).message);
            toast("Couldn't load your diary", "error", (e as Error).message);
          }
        }
        // Reload only when the account actually changes. Supabase also sends SIGNED_IN when a tab regains focus.
        const hadUser = !!user;
        sb.auth.onAuthStateChange((event, session) => {
          if ((event === "SIGNED_IN" && !hadUser && session) || (event === "SIGNED_OUT" && hadUser)) window.location.reload();
        });
      }
      if (!cancelled) setReady(true);
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const readyRef = useRef(false);
  readyRef.current = ready;

  // Write any unsaved changes now. Also runs when the tab is hidden or closed, so a fast close never loses an entry.
  const flush = useCallback(() => {
    if (!readyRef.current || !dirty.current) return;
    dirty.current = false;
    providerRef.current
      .save(libRef.current)
      .then(() => setSaveError(null))
      .catch((e: Error) => {
        setSaveError(e.message);
        toast("Couldn't save", "error", e.message);
      });
  }, [toast]);

  // Save after changes: right away on this device, debounced for Supabase
  useEffect(() => {
    if (!ready || !dirty.current) return;
    const t = setTimeout(flush, providerRef.current.kind === "local" ? 0 : 350);
    return () => clearTimeout(t);
  }, [lib, ready, flush]);

  useEffect(() => {
    const onHide = () => document.visibilityState === "hidden" && flush();
    window.addEventListener("pagehide", flush);
    document.addEventListener("visibilitychange", onHide);
    return () => {
      window.removeEventListener("pagehide", flush);
      document.removeEventListener("visibilitychange", onHide);
    };
  }, [flush]);

  const mutate = useCallback((fn: (l: Library) => Library) => {
    dirty.current = true;
    setLib((l) => fn(l));
  }, []);

  // Artist photos from Spotify, for covers: fill in artists that have none, in the background.
  // Names Spotify has no exact match for are skipped for a week. Without Spotify keys this does nothing.
  const artistCount = lib.artists.length;
  const photoLookup = useRef(false);
  useEffect(() => {
    if (!ready || photoLookup.current) return;
    const MISS_KEY = "afterset:spotify-miss";
    // Photos found before, kept in this browser too: an artist someone else added can't be updated
    // in the shared catalogue, so without this it would be looked up again on every visit
    const FOUND_KEY = "afterset:spotify-photos";
    const WEEK = 7 * 24 * 3600 * 1000;
    let misses: Record<string, number> = {};
    let foundBefore: Record<string, { spotifyId: string; imageUrl: string }> = {};
    try { misses = JSON.parse(localStorage.getItem(MISS_KEY) ?? "{}"); } catch {}
    try { foundBefore = JSON.parse(localStorage.getItem(FOUND_KEY) ?? "{}"); } catch {}
    const known = libRef.current.artists.filter((a) => !a.imageUrl && foundBefore[a.name.trim().toLowerCase()]);
    if (known.length) {
      mutate((l) => ({
        ...l,
        artists: l.artists.map((a) => {
          const m = !a.imageUrl ? foundBefore[a.name.trim().toLowerCase()] : undefined;
          return m ? { ...a, imageUrl: m.imageUrl, externalIds: { ...a.externalIds, spotify: a.externalIds?.spotify ?? m.spotifyId } } : a;
        }),
      }));
    }
    const todo = libRef.current.artists.filter((a) => !a.imageUrl && !foundBefore[a.name.trim().toLowerCase()] && !(Date.now() - (misses[a.name.toLowerCase()] ?? 0) < WEEK));
    if (!todo.length) return;
    photoLookup.current = true;
    let stop = false;
    void (async () => {
      for (let i = 0; i < todo.length && !stop; i += 20) {
        const batch = todo.slice(i, i + 20);
        const res = await fetch("/api/artists/match", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ artists: batch.map((a) => ({ name: a.name, spotifyId: a.externalIds?.spotify })) }) }).catch(() => null);
        const body = res?.ok ? ((await res.json()) as { matches: Record<string, { spotifyId: string; imageUrl: string } | null>; configured: boolean; error?: string }) : null;
        if (!body?.configured) break;
        const found = Object.entries(body.matches).filter((e): e is [string, { spotifyId: string; imageUrl: string }] => !!e[1]);
        for (const [name, m] of Object.entries(body.matches)) {
          if (m) foundBefore[name.trim().toLowerCase()] = m;
          else misses[name.toLowerCase()] = Date.now();
        }
        try { localStorage.setItem(MISS_KEY, JSON.stringify(misses)); localStorage.setItem(FOUND_KEY, JSON.stringify(foundBefore)); } catch {}
        if (found.length && !stop) {
          const byName = new Map(found.map(([n, m]) => [n.toLowerCase(), m]));
          mutate((l) => ({
            ...l,
            artists: l.artists.map((a) => {
              const m = !a.imageUrl ? byName.get(a.name.trim().toLowerCase()) : undefined;
              return m ? { ...a, imageUrl: m.imageUrl, externalIds: { ...a.externalIds, spotify: a.externalIds?.spotify ?? m.spotifyId } } : a;
            }),
          }));
        }
        if (body.error) break; // Spotify busy or refusing: try again on a later visit
      }
      photoLookup.current = false;
    })();
    return () => { stop = true; photoLookup.current = false; };
  }, [ready, artistCount, mutate]);

  // Genres, looked up once per artist on the server (MusicBrainz, then Last.fm) and stored on the
  // artist. Results are also kept in this browser, for shared artists whose row we can't update.
  // A correction by the user is never overwritten (applyGenre checks again when the answer arrives).
  const genreLookup = useRef(false);
  useEffect(() => {
    if (!ready || genreLookup.current) return;
    const CACHE_KEY = "afterset:genres";
    let cache: Record<string, GenreResult & { at: string }> = {};
    try { cache = JSON.parse(localStorage.getItem(CACHE_KEY) ?? "{}"); } catch {}
    const now = Date.now();
    const fresh = (r?: { at: string; source: string }) => !!r && (r.source !== "none" || now - Date.parse(r.at) < GENRE_RETRY_DAYS * 86_400_000);
    const cached = libRef.current.artists.filter((a) => needsGenre(a, now) && fresh(cache[a.id]));
    if (cached.length) {
      const ids = new Set(cached.map((a) => a.id));
      mutate((l) => ({ ...l, artists: l.artists.map((a) => (ids.has(a.id) && needsGenre(a, now) ? applyGenre(a, cache[a.id], cache[a.id].at) : a)) }));
    }
    const todo = libRef.current.artists.filter((a) => needsGenre(a, now) && !fresh(cache[a.id]));
    if (!todo.length) return;
    genreLookup.current = true;
    let stop = false;
    void (async () => {
      let waits = 0;
      for (let i = 0; i < todo.length && !stop; i += 6) {
        const batch = todo.slice(i, i + 6).filter((a) => !cache[a.id]);
        if (!batch.length) continue;
        const res = await fetch("/api/artists/genres", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ artists: batch.map((a) => ({ id: a.id, name: a.name, spotifyId: a.externalIds?.spotify, musicbrainzId: a.externalIds?.musicbrainz })) }),
        }).catch(() => null);
        const body = res?.ok ? ((await res.json()) as { results: Record<string, GenreResult>; error?: string; retryAfter?: number }) : null;
        if (!body) break;
        const at = new Date().toISOString();
        const got = Object.entries(body.results);
        for (const [id, r] of got) cache[id] = { ...r, at };
        try { localStorage.setItem(CACHE_KEY, JSON.stringify(cache)); } catch {}
        if (got.length && !stop) mutate((l) => ({ ...l, artists: l.artists.map((a) => (body.results[a.id] ? applyGenre(a, body.results[a.id], at) : a)) }));
        if (body.error) {
          // Busy (our per-minute limit or MusicBrainz): wait and carry on with this batch, a few
          // times at most; a service that stays down is tried again on a later visit
          if (++waits > 6) break;
          await new Promise((r) => setTimeout(r, Math.min(90, body.retryAfter ?? 30) * 1000));
          i -= 6;
        }
      }
      genreLookup.current = false;
    })();
    return () => { stop = true; genreLookup.current = false; };
  }, [ready, artistCount, mutate]);

  const ensureFriend = (l: Library, name: string): [Library, string] => {
    const existing = l.friends.find((f) => f.name.toLowerCase() === name.trim().toLowerCase());
    if (existing) return [l, existing.id];
    const f: Friend = { id: uid("f"), name: name.trim(), hue: hashHue(name) };
    return [{ ...l, friends: [...l.friends, f] }, f.id];
  };

  /** Finds the artist in the library (by Spotify id, then name) or adds it. */
  const ensureArtist = (l: Library, pick: ArtistPick, genre?: Genre): [Library, Artist] => {
    const name = pick.name.trim();
    const found =
      (pick.id && l.artists.find((a) => a.id === pick.id)) ||
      (pick.spotifyId && l.artists.find((a) => a.externalIds?.spotify === pick.spotifyId)) ||
      l.artists.find((a) => a.name.toLowerCase() === name.toLowerCase());
    if (found) {
      // Fill in Spotify details the first time we learn them; never overwrite what's there.
      if (pick.spotifyId && !found.externalIds?.spotify) {
        const updated: Artist = { ...found, externalIds: { ...found.externalIds, spotify: pick.spotifyId }, imageUrl: found.imageUrl ?? pick.imageUrl };
        return [{ ...l, artists: l.artists.map((a) => (a.id === found.id ? updated : a)) }, updated];
      }
      return [l, found];
    }
    const artist: Artist = {
      id: `${slugify(name) || "artist"}-${uid("x").slice(-4)}`,
      name,
      genre: genre ?? GENERIC_GENRE,
      hue: hashHue(name),
      ...(pick.imageUrl ? { imageUrl: pick.imageUrl } : {}),
      ...(pick.spotifyId ? { externalIds: { spotify: pick.spotifyId } } : {}),
    };
    return [{ ...l, artists: [...l.artists, artist] }, artist];
  };

  const logExperience = useCallback(
    async (input: LogInput) => {
      // Work out the attendance id before the state update, so it can be returned right away
      const prior = input.catalogEvent ? libRef.current.attendances.find((a) => a.eventId === input.catalogEvent!.event.id) : undefined;
      const attId = prior?.id ?? uid("a");
      const photoUrls = await Promise.all(input.photos.map((p, i) => providerRef.current.storePhoto(p, `${attId}-${i}`)));
      const fitUrls = await Promise.all((input.fits ?? []).slice(0, MAX_FITS).map((p, i) => providerRef.current.storePhoto(p, `${attId}-fit-${i}`)));
      mutate((l0) => {
        let l = { ...l0 };
        let eventId: string;
        let performanceIds: string[] = [];

        if (input.catalogEvent) {
          const c = input.catalogEvent;
          eventId = c.event.id;
          const has = <T extends { id: string }>(arr: T[], id: string) => arr.some((x) => x.id === id);
          if (c.venue && !has(l.venues, c.venue.id)) l.venues = [...l.venues, c.venue];
          if (!has(l.events, c.event.id)) l.events = [...l.events, c.event];
          const newArtists = c.artists.filter((a) => !has(l.artists, a.id));
          if (newArtists.length) l.artists = [...l.artists, ...newArtists];
          const newPerfs = c.performances.filter((p) => !has(l.performances, p.id));
          if (newPerfs.length) l.performances = [...l.performances, ...newPerfs];
          const seen = new Set(input.seenArtistIds ?? c.artists.map((a) => a.id));
          performanceIds = c.performances.filter((p) => seen.has(p.artistId)).map((p) => p.id);
        } else if (input.manual) {
          const m = input.manual;
          const place = resolvePlace(m.city, getEntries(l0).concat(getPlanned(l0)).map((e) => e.place));
          // A venue only when one was given. Reuse one with the same name in the same city.
          const venueName = m.venueName?.trim();
          let venue: Venue | undefined;
          if (venueName) {
            venue = l.venues.find((v) => v.name.toLowerCase() === venueName.toLowerCase() && v.city.toLowerCase() === place.city.toLowerCase());
            if (!venue) {
              const jitter = () => (place.lat || place.lng ? (Math.random() - 0.5) * 0.04 : 0);
              venue = { id: uid("v"), name: venueName, ...place, lat: place.lat + jitter(), lng: place.lng + jitter() } satisfies Venue;
              l.venues = [...l.venues, venue];
            }
          }
          // Always a new event of the person's own: never matched to someone else's show by artist and city.
          eventId = uid("e");
          const event: MusicEvent = {
            id: eventId,
            name: m.name.trim(),
            type: m.type,
            ...(venue ? { venueId: venue.id } : { place }),
            startDate: m.date,
            endDate: m.endDate || undefined,
            hue: hashHue(m.name + m.date),
            source: "manual",
          };
          l.events = [...l.events, event];
          const seen = new Set<string>();
          const perfs = m.artists
            .map((a) => ({ ...a, name: a.name.trim() }))
            .filter((a) => a.name && !seen.has(a.name.toLowerCase()) && seen.add(a.name.toLowerCase()))
            .map((pick, i) => {
              const [nl, artist] = ensureArtist(l, pick, m.genre);
              l = nl;
              return { id: uid("p"), eventId, artistId: artist.id, isHeadliner: i === 0 || m.type !== "festival" };
            });
          l.performances = [...l.performances, ...perfs];
          performanceIds = perfs.map((p) => p.id);
        } else throw new Error("Nothing to log");

        // Friends
        const friendIds = [...input.friendIds];
        for (const name of input.newFriendNames) {
          const [nl, id] = ensureFriend(l, name);
          l = nl;
          if (!friendIds.includes(id)) friendIds.push(id);
        }

        // One attendance per event, so logging the same festival twice updates it instead of double-counting
        const existing = l.attendances.find((a) => a.eventId === eventId);
        const id = existing?.id ?? attId;
        // Per-set notes arrive keyed by artist name (lower case); store them by performance id
        let sets: Record<string, SetNote> | undefined;
        if (input.sets && input.status === "attended") {
          sets = {};
          for (const pid of performanceIds) {
            const perf = l.performances.find((p) => p.id === pid);
            const artist = perf && l.artists.find((a) => a.id === perf.artistId);
            const n = artist && input.sets[artist.name.toLowerCase()];
            if (n && (n.rating || n.note?.trim())) sets[pid] = { rating: n.rating || undefined, note: n.note?.trim() || undefined };
          }
          if (!Object.keys(sets).length) sets = undefined;
        }
        const att: Attendance = {
          id,
          userId: l.user.id,
          eventId,
          status: input.status,
          performanceIds,
          friendIds,
          createdAt: existing?.createdAt ?? new Date().toISOString(),
          ticket: { ...(existing?.ticket ?? { ticketNo: `AS-${id.slice(-6).toUpperCase()}` }), ...(input.ticket?.price ? { price: input.ticket.price } : {}), ...(input.ticket?.section ? { section: input.ticket.section } : {}) },
          liked: input.liked ?? existing?.liked,
          tags: input.tags?.length ? input.tags : existing?.tags,
          sets: sets ?? existing?.sets,
        };
        l.attendances = existing ? l.attendances.map((a) => (a.id === id ? att : a)) : [...l.attendances, att];

        if (input.status === "attended" && (input.rating || input.body || input.favouriteSong || input.favouriteMoment)) {
          const prev = l.reviews.find((r) => r.attendanceId === id);
          const review: Review = {
            id: prev?.id ?? uid("r"),
            attendanceId: id,
            rating: input.rating || undefined,
            body: input.body?.trim() || undefined,
            favouriteSong: input.favouriteSong?.trim() || undefined,
            favouriteMoment: input.favouriteMoment?.trim() || undefined,
            createdAt: new Date().toISOString(),
          };
          l.reviews = prev ? l.reviews.map((r) => (r.id === prev.id ? review : r)) : [...l.reviews, review];
        }
        if (photoUrls.length) l.photos = [...l.photos, ...photoUrls.map((url) => ({ id: uid("ph"), attendanceId: id, url }))];
        if (fitUrls.length && input.status === "attended") {
          const room = MAX_FITS - l.photos.filter((p) => p.attendanceId === id && p.kind === "fit").length;
          l.photos = [...l.photos, ...fitUrls.slice(0, Math.max(0, room)).map((url) => ({ id: uid("ph"), attendanceId: id, url, kind: "fit" as const }))];
        }

        // Want to see: artists you have now seen move to the Seen section on that page (worked out from the diary).
        return l;
      });
      return attId;
    },
    [mutate],
  );

  const value: StoreValue = useMemo(
    () => ({
      lib,
      ready,
      mode,
      cloudAvailable: supabaseConfigured,
      sessionEmail,
      saveError,
      toasts,
      toast,
      dismissToast: (id) => setToasts((t) => t.filter((x) => x.id !== id)),
      signedIn,
      demo: signedIn && mode !== "cloud",
      tryDemo: () => {
        window.localStorage.setItem(SESSION_KEY, "1");
        setSignedIn(true);
      },
      signIn: async () => {
        const sb = getSupabase();
        if (sb) {
          // Leaving the demo: its sample diary must not be offered to the new account
          if (window.localStorage.getItem(SESSION_KEY) === "1") {
            dirty.current = false;
            window.localStorage.removeItem(SESSION_KEY);
            LocalLibraryProvider.clear();
          }
          await sb.auth.signInWithOAuth({ provider: "google", options: { redirectTo: `${window.location.origin}/` } });
          return;
        }
        // No Supabase project yet: sign in locally, the diary stays in this browser.
        window.localStorage.setItem(SESSION_KEY, "1");
        setSignedIn(true);
      },
      signInWithGoogleToken: async (idToken, nonce) => {
        const sb = getSupabase();
        if (!sb) throw new Error("Sign-in isn’t connected");
        if (window.localStorage.getItem(SESSION_KEY) === "1") {
          dirty.current = false;
          window.localStorage.removeItem(SESSION_KEY);
          LocalLibraryProvider.clear();
        }
        const { error } = await sb.auth.signInWithIdToken({ provider: "google", token: idToken, nonce });
        if (error) throw error;
        // Load the account the same way a redirect sign-in does
        window.location.reload();
      },
      logExperience,
      updateReview: (attendanceId, patch) =>
        mutate((l) => {
          const prev = l.reviews.find((r) => r.attendanceId === attendanceId);
          const next: Review = { id: prev?.id ?? uid("r"), attendanceId, createdAt: prev?.createdAt ?? new Date().toISOString(), ...prev, ...patch };
          return { ...l, reviews: prev ? l.reviews.map((r) => (r.id === prev.id ? next : r)) : [...l.reviews, next] };
        }),
      updateAttendance: (attendanceId, patch) =>
        mutate((l) => ({ ...l, attendances: l.attendances.map((a) => (a.id === attendanceId ? { ...a, ...patch } : a)) })),
      setArtistGenre: (artistId, genre) => {
        mutate((l) => ({ ...l, artists: l.artists.map((a) => (a.id === artistId ? correctGenre(a, genre) : a)) }));
        toast("Genre updated");
      },
      setEventDate: (eventId, startDate) =>
        mutate((l) => ({
          ...l,
          events: l.events.map((e) => {
            if (e.id !== eventId || e.startDate === startDate) return e;
            const day = 86400000;
            const len = e.endDate ? Math.round((Date.parse(e.endDate) - Date.parse(e.startDate)) / day) : 0;
            const endDate = e.endDate ? new Date(Date.parse(startDate) + len * day).toISOString().slice(0, 10) : undefined;
            return { ...e, startDate, ...(endDate ? { endDate } : {}) };
          }),
        })),
      setFriendsByName: (attendanceId, names) =>
        mutate((l0) => {
          let l = l0;
          const ids: string[] = [];
          for (const n of names.map((x) => x.trim()).filter(Boolean)) {
            const [nl, id] = ensureFriend(l, n);
            l = nl;
            if (!ids.includes(id)) ids.push(id);
          }
          return { ...l, attendances: l.attendances.map((a) => (a.id === attendanceId ? { ...a, friendIds: ids } : a)) };
        }),
      saveList: (input) => {
        const now = new Date().toISOString();
        const prev = input.id ? lib.lists.find((x) => x.id === input.id) : undefined;
        const base = slugify(input.title) || "list";
        const taken = new Set(lib.lists.filter((x) => x.id !== prev?.id).map((x) => x.slug));
        let slug = base;
        for (let i = 2; taken.has(slug); i++) slug = `${base}-${i}`;
        const list: ShowList = {
          ranked: false,
          isPublic: true,
          items: [],
          ...prev,
          ...input,
          id: prev?.id ?? uid("l"),
          createdAt: prev?.createdAt ?? now,
          slug,
          updatedAt: now,
        };
        mutate((l) => ({ ...l, lists: prev ? l.lists.map((x) => (x.id === list.id ? list : x)) : [list, ...l.lists] }));
        return list;
      },
      deleteList: (id) => mutate((l) => ({ ...l, lists: l.lists.filter((x) => x.id !== id) })),
      addToList: (listId, attendanceId) => {
        const list = lib.lists.find((x) => x.id === listId);
        if (!list) return;
        if (list.items.some((i) => i.attendanceId === attendanceId)) {
          toast("Already in this list", "ok", list.title);
          return;
        }
        mutate((l) => ({ ...l, lists: l.lists.map((x) => (x.id === listId ? { ...x, items: [...x.items, { attendanceId }], updatedAt: new Date().toISOString() } : x)) }));
        toast("Added to list", "ok", list.title);
      },
      deleteAttendance: (attendanceId) =>
        mutate((l) => ({
          ...l,
          attendances: l.attendances.filter((a) => a.id !== attendanceId),
          reviews: l.reviews.filter((r) => r.attendanceId !== attendanceId),
          photos: l.photos.filter((p) => p.attendanceId !== attendanceId),
          favourites: l.favourites.filter((f) => f !== attendanceId),
          lists: l.lists.map((x) => ({ ...x, items: x.items.filter((i) => i.attendanceId !== attendanceId) })),
        })),
      addPhotos: async (attendanceId, dataUrls, kind) => {
        const room = kind === "fit" ? Math.max(0, MAX_FITS - libRef.current.photos.filter((p) => p.attendanceId === attendanceId && p.kind === "fit").length) : dataUrls.length;
        const take = dataUrls.slice(0, room);
        if (!take.length) return;
        const stamp = Date.now();
        const urls = await Promise.all(take.map((d, i) => providerRef.current.storePhoto(d, `${attendanceId}-${kind === "fit" ? "fit-" : ""}${stamp}-${i}`)));
        mutate((l) => ({ ...l, photos: [...l.photos, ...urls.map((url) => ({ id: uid("ph"), attendanceId, url, ...(kind ? { kind } : {}) }))] }));
      },
      replacePhoto: async (photoId, dataUrl) => {
        const p = libRef.current.photos.find((x) => x.id === photoId);
        if (!p) return;
        const url = await providerRef.current.storePhoto(dataUrl, `${p.attendanceId}-${p.kind === "fit" ? "fit-" : ""}${Date.now()}`);
        mutate((l) => ({ ...l, photos: l.photos.map((x) => (x.id === photoId ? { ...x, url, artSeed: undefined } : x)) }));
      },
      removePhoto: (photoId) => mutate((l) => ({ ...l, photos: l.photos.filter((p) => p.id !== photoId) })),
      toggleFavourite: (attendanceId) => {
        const on = lib.favourites.includes(attendanceId);
        if (!on && lib.favourites.length >= 4) {
          toast("Your top four is full", "error", "Unpin one first.");
          return;
        }
        mutate((l) => ({ ...l, favourites: on ? l.favourites.filter((f) => f !== attendanceId) : [...l.favourites, attendanceId] }));
        toast(on ? "Removed from your top four" : "Pinned to your top four");
      },
      toggleBucket: (artistId) => {
        const on = lib.bucketList.some((b) => b.artistId === artistId);
        mutate((l) => ({
          ...l,
          bucketList: on ? l.bucketList.filter((b) => b.artistId !== artistId) : [...l.bucketList, { id: uid("b"), artistId, addedAt: todayISO(), priority: 2 }],
        }));
        toast(on ? "Removed from Want to see" : "Added to Want to see");
      },
      addBucketArtist: (name, genre) =>
        mutate((l) => {
          let artist = l.artists.find((a) => a.name.toLowerCase() === name.trim().toLowerCase());
          let artists = l.artists;
          if (!artist) {
            artist = { id: `${slugify(name)}-${uid("x").slice(-4)}`, name: name.trim(), genre: genre ?? GENERIC_GENRE, hue: hashHue(name) };
            artists = [...artists, artist];
          }
          if (l.bucketList.some((b) => b.artistId === artist!.id)) return l;
          return { ...l, artists, bucketList: [...l.bucketList, { id: uid("b"), artistId: artist.id, addedAt: todayISO(), priority: 2 }] };
        }),
      updateBucket: (id, patch) => mutate((l) => ({ ...l, bucketList: l.bucketList.map((b) => (b.id === id ? { ...b, ...patch } : b)) })),
      updateProfile: (patch) => mutate((l) => ({ ...l, user: { ...l.user, ...patch } })),
      addFriend: (name) => {
        const existing = lib.friends.find((f) => f.name.toLowerCase() === name.trim().toLowerCase());
        if (existing) return existing;
        const f: Friend = { id: uid("f"), name: name.trim(), hue: hashHue(name) };
        mutate((l) => ({ ...l, friends: [...l.friends, f] }));
        return f;
      },
      resetDemo: () => {
        mutate(() => buildSeedLibrary());
        toast("Sample diary restored");
      },
      startFresh: () => {
        mutate((l) => ({ ...l, events: [], performances: [], attendances: [], reviews: [], photos: [], favourites: [], bucketList: [], friends: [], lists: [] }));
        toast("Diary cleared", "ok", "Add your first show.");
      },
      importLibrary: (next) => {
        mutate(() => next);
        toast("Diary imported");
      },
      signOut: async () => {
        const wasDemo = window.localStorage.getItem(SESSION_KEY) === "1";
        window.localStorage.removeItem(SESSION_KEY);
        setSignedIn(false);
        if (wasDemo && supabaseConfigured) {
          // Where accounts exist, leaving the demo resets it, so it never mixes with a real diary
          dirty.current = false;
          LocalLibraryProvider.clear();
          setLib(buildSeedLibrary());
          return;
        }
        if (!wasDemo) await getSupabase()?.auth.signOut();
      },
    }),
    [lib, ready, mode, sessionEmail, saveError, toasts, toast, logExperience, mutate, signedIn],
  );

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

export function useStore() {
  const v = useContext(StoreContext);
  if (!v) throw new Error("useStore must be used inside <StoreProvider>");
  return v;
}
