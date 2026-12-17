/* Checks genre lookup (with a fake MusicBrainz and Last.fm, no network), tag normalisation, user
 * corrections, and the Top Genres ranking in Wrapped. */
import { applyGenre, correctGenre, needsGenre, normalizeGenre, rankGenres } from "../src/lib/genres";
import { buildSeedLibrary } from "../src/lib/seed";
import { GenreLookupError, lookupGenre, resetThrottle, type LookupDeps } from "../src/lib/server/genres";
import { yearlyWrapped } from "../src/lib/wrapped";
import type { Artist, Attendance, Genre, Library, MusicEvent, Performance } from "../src/lib/types";

let fails = 0;
const ok = (c: boolean, m: string) => {
  console.log(`${c ? "✓" : "✗"} ${m}`);
  if (!c) fails++;
};

// ---------------------------------------------------------------- fake services
type Route = (url: URL) => { status?: number; body?: unknown } | undefined;
function deps(route: Route, lastfmKey?: string): LookupDeps & { calls: string[] } {
  let clock = 0;
  const calls: string[] = [];
  return {
    calls,
    now: () => clock,
    sleep: async (ms) => void (clock += ms),
    lastfmKey,
    userAgent: "Afterset-test",
    fetch: (async (input: string | URL) => {
      const url = new URL(String(input));
      calls.push(url.hostname + url.pathname);
      const r = route(url) ?? { status: 404, body: {} };
      return new Response(JSON.stringify(r.body ?? {}), { status: r.status ?? 200, headers: { "content-type": "application/json" } });
    }) as typeof fetch,
  };
}
const mbArtist = (id: string, genres: [string, number][], tags: [string, number][] = []) => ({ id, name: "x", genres: genres.map(([name, count]) => ({ name, count })), tags: tags.map(([name, count]) => ({ name, count })) });
const search = (url: URL) => decodeURIComponent(url.searchParams.get("query") ?? "");

async function main() {
  console.log("-- tag normalisation");
  ok(normalizeGenre([{ name: "deep house", count: 5 }, { name: "house", count: 3 }]) === "House", "deep house + house → House");
  ok(normalizeGenre([{ name: "melodic techno", count: 4 }, { name: "techno", count: 2 }]) === "Melodic Techno", "melodic techno outranks plain techno");
  ok(normalizeGenre([{ name: "hip hop", count: 3 }, { name: "pop", count: 1 }]) === "Hip-Hop & R&B", "hip hop with a pop vote → Hip-Hop & R&B");
  ok(normalizeGenre([{ name: "british" }, { name: "female vocalists" }]) === null, "non-genre tags → no genre (Unknown, not Other)");
  ok(normalizeGenre([{ name: "jazz", count: 9 }]) === "Other", "a real genre outside the categories → Other");
  ok(normalizeGenre([{ name: "edm", count: 9 }, { name: "house", count: 2 }]) === "House", "a named genre beats Other");
  ok(normalizeGenre([{ name: "warehouse party" }]) === null, "whole words only: 'warehouse' isn't house");

  console.log("-- lookup: success and identity");
  resetThrottle();
  let d = deps((u) => {
    if (u.pathname === "/ws/2/artist") return { body: { artists: [{ id: "mb-fred", name: "Fred again..", score: 100 }, { id: "mb-other", name: "Fred", score: 80 }] } };
    if (u.pathname === "/ws/2/artist/mb-fred") return { body: mbArtist("mb-fred", [["house", 6], ["uk garage", 3]]) };
  });
  let r = await lookupGenre({ name: "Fred again.." }, d);
  ok(r.genre === "House" && r.source === "musicbrainz" && r.musicbrainzId === "mb-fred", "exact-name search match → MusicBrainz genre");
  ok(r.tags[0] === "house" && r.tags.includes("uk garage"), "original tags are kept, most relevant first");

  resetThrottle();
  d = deps((u) => {
    if (u.pathname === "/ws/2/url") return { body: { relations: [{ artist: { id: "mb-right", name: "Bunt." } }] } };
    if (u.pathname === "/ws/2/artist") return { body: { artists: [{ id: "mb-wrong", name: "Bunt", score: 100 }] } };
    if (u.pathname === "/ws/2/artist/mb-right") return { body: mbArtist("mb-right", [["indie dance", 4]]) };
    if (u.pathname === "/ws/2/artist/mb-wrong") return { body: mbArtist("mb-wrong", [["punk", 9]]) };
  });
  r = await lookupGenre({ name: "Bunt", spotifyId: "4abcdefghijKLMNOP" }, d);
  ok(r.musicbrainzId === "mb-right" && r.genre === "Melodic Techno", "the stored Spotify id decides the artist, not a same-name search hit");

  resetThrottle();
  d = deps((u) => {
    if (u.pathname === "/ws/2/artist") return { body: { artists: [{ id: "mb-a", name: "Nanku", score: 100 }, { id: "mb-b", name: "Nanku", score: 100 }] } };
    return { body: mbArtist("mb-a", [["techno", 5]]) };
  });
  r = await lookupGenre({ name: "Nanku" }, d);
  ok(r.genre === "Unknown" && r.source === "none" && !d.calls.some((c) => c.endsWith("/artist/mb-a")), "two artists with the same name → Unknown, no guess");

  resetThrottle();
  d = deps((u) => (u.pathname === "/ws/2/artist" ? { body: { artists: [{ id: "mb-z", name: "Zedd (DJ)", score: 90 }] } } : undefined));
  r = await lookupGenre({ name: "Zed" }, d);
  ok(r.genre === "Unknown" && !r.musicbrainzId, "no exact name match → Unknown");

  console.log("-- lookup: fallback and failure");
  resetThrottle();
  d = deps((u) => {
    if (u.pathname === "/ws/2/artist") return { body: { artists: [{ id: "mb-q", name: "Quiet One", score: 100 }] } };
    if (u.pathname === "/ws/2/artist/mb-q") return { body: mbArtist("mb-q", [], [["seen live", 3]]) };
    if (u.hostname === "ws.audioscrobbler.com") return { body: { toptags: { tag: [{ name: "drum and bass", count: 100 }, { name: "electronic", count: 40 }, { name: "rare", count: 2 }] } } };
  }, "test-key");
  r = await lookupGenre({ name: "Quiet One" }, d);
  ok(r.genre === "Bass" && r.source === "lastfm" && r.musicbrainzId === "mb-q", "MusicBrainz has no genre → Last.fm top tags");
  ok(!r.tags.includes("rare"), "Last.fm's low-weight tags are dropped");
  ok(d.calls.some((c) => c.includes("audioscrobbler")), "Last.fm queried by MusicBrainz id");

  resetThrottle();
  d = deps((u) => (u.pathname === "/ws/2/artist" ? { body: { artists: [] } } : undefined));
  r = await lookupGenre({ name: "Nobody" }, d);
  ok(r.genre === "Unknown" && !d.calls.some((c) => c.includes("audioscrobbler")), "no Last.fm key: Last.fm isn't called");

  resetThrottle();
  d = deps((u) => (u.hostname === "ws.audioscrobbler.com" ? { status: 500 } : { body: { artists: [] } }), "test-key");
  r = await lookupGenre({ name: "Nobody" }, d);
  ok(r.genre === "Unknown", "Last.fm failing → Unknown, not an error");

  resetThrottle();
  d = deps(() => ({ status: 503 }));
  let threw: unknown = null;
  try {
    await lookupGenre({ name: "Anyone" }, d);
  } catch (e) {
    threw = e;
  }
  ok(threw instanceof GenreLookupError, "MusicBrainz busy → GenreLookupError (retried later, nothing stored)");

  resetThrottle();
  d = deps((u) => (u.pathname === "/ws/2/artist" ? { body: { artists: [{ id: "m", name: "A", score: 100 }] } } : { body: mbArtist("m", [["pop", 1]]) }));
  await lookupGenre({ name: "A" }, d);
  ok(d.now() >= 1100, "MusicBrainz calls are spaced at least 1.1 s apart");

  console.log("-- corrections and what gets looked up");
  const base: Artist = { id: "ar-x", name: "X", genre: "Unknown", hue: 1 };
  const corrected = correctGenre(base, "Techno");
  ok(!needsGenre(corrected), "a corrected artist is never looked up");
  ok(applyGenre(corrected, { genre: "Pop", tags: ["pop"], source: "musicbrainz" }).genre === "Techno", "a lookup answer never overwrites a correction");
  ok(needsGenre(base) && needsGenre({ ...base, genre: "Other" }), "Unknown and legacy Other are looked up");
  ok(!needsGenre({ ...base, genre: "House" }), "a legacy named genre is kept");
  const miss = applyGenre(base, { genre: "Unknown", tags: [], source: "none" }, new Date().toISOString());
  ok(!needsGenre(miss), "a recent miss isn't looked up again");
  ok(needsGenre(miss, Date.now() + 31 * 86_400_000), "a miss is retried after 30 days");
  const found = applyGenre(base, { genre: "House", tags: ["house"], source: "musicbrainz", musicbrainzId: "mb-1" });
  ok(found.externalIds?.musicbrainz === "mb-1" && found.genreSource === "musicbrainz" && !needsGenre(found), "a found genre is stored with its MusicBrainz id");

  console.log("-- Top Genres ranking");
  const genres: Record<string, Genre> = { H1: "House", H2: "House", H3: "House", H4: "House", H5: "House", T1: "Techno", P1: "Pop", I1: "Indie / Alt", B1: "Bass", S1: "Soul & Funk", R1: "Hip-Hop & R&B", U1: "Unknown", O1: "Other", L1: "Pop", L2: "Pop", L3: "Pop" };
  type Show = { id: string; date: string; seen: string[]; lineup?: string[]; status?: "attended" | "planned"; festival?: boolean };
  function diary(shows: Show[]): Library {
    const seed = buildSeedLibrary();
    const artists = new Map<string, Artist>();
    const events: MusicEvent[] = [], performances: Performance[] = [], attendances: Attendance[] = [];
    for (const s of shows) {
      events.push({ id: `e-${s.id}`, name: s.festival ? "Big Festival" : s.seen[0], type: s.festival ? "festival" : "concert", place: { city: "London", country: "United Kingdom", countryCode: "GB", lat: 51.5, lng: -0.12 }, startDate: s.date, hue: 1, source: "manual" });
      const all = [...s.seen, ...(s.lineup ?? [])];
      const pids = all.map((name, i) => {
        if (!artists.has(name)) artists.set(name, { id: `ar-${name}`, name, genre: genres[name] ?? "Unknown", hue: 1 });
        const p = { id: `p-${s.id}-${i}`, eventId: `e-${s.id}`, artistId: `ar-${name}` };
        performances.push(p);
        return p.id;
      });
      // Only the sets marked as seen are on the attendance; the rest is the advertised lineup
      attendances.push({ id: `a-${s.id}`, userId: seed.user.id, eventId: `e-${s.id}`, status: s.status ?? "attended", performanceIds: pids.slice(0, s.seen.length), friendIds: [], createdAt: `${s.date}T23:00:00Z` });
    }
    return { ...seed, artists: [...artists.values()], venues: [], events, performances, attendances, reviews: [], photos: [], friends: [], bucketList: [], favourites: [], lists: [] };
  }

  let w = yearlyWrapped(diary([
    { id: "f", date: "2026-07-01", festival: true, seen: ["H1", "T1", "P1"], lineup: ["L1", "L2", "L3"] },
    { id: "c1", date: "2026-03-01", seen: ["T1"] },
    { id: "c2", date: "2026-04-01", seen: ["T1"] },
  ]), 2026);
  ok(w.topGenres?.map((g) => `${g.genre}:${g.count}`).join() === "Techno:3,House:1,Pop:1", "festival artists count to their own genres; T1 seen three times counts 3; ties alphabetical");
  ok(!w.topGenres?.some((g) => g.genre === "Pop" && g.count > 1), "the festival's advertised lineup isn't counted");

  w = yearlyWrapped(diary([{ id: "f", date: "2026-07-01", festival: true, seen: ["H1", "H2", "H3", "H4", "H5", "T1"] }]), 2026);
  ok(w.topGenres?.[0].genre === "House" && w.topGenres[0].count === 5, "five House artists at one festival count 5");

  w = yearlyWrapped(diary([{ id: "1", date: "2026-01-01", seen: ["H1", "T1", "P1", "I1", "B1", "S1", "R1"] }]), 2026);
  ok(w.topGenres?.length === 5 && w.topGenres.map((g) => g.genre).join() === "Bass,Hip-Hop & R&B,House,Indie / Alt,Pop", "at most five, all tied → alphabetical");

  w = yearlyWrapped(diary([{ id: "1", date: "2026-01-01", seen: ["H1", "H2", "T1", "U1"] }]), 2026);
  ok(w.topGenres?.length === 2 && !w.topGenres.some((g) => g.genre === "Unknown"), "fewer than five: only the genres there are; Unknown left out");

  w = yearlyWrapped(diary([{ id: "1", date: "2026-01-01", seen: ["H1", "O1", "U1", "T1", "P1"] }]), 2026);
  ok(!w.topGenres?.some((g) => g.genre === "Other"), "Other is never ranked");

  w = yearlyWrapped(diary([
    { id: "old", date: "2025-05-01", seen: ["P1", "L1", "L2", "L3"] },
    { id: "new", date: "2026-05-01", seen: ["H1", "H2", "T1"] },
    { id: "plan", date: "2026-11-01", seen: ["P1", "L1", "L2"], status: "planned" },
  ]), 2026);
  ok(w.topGenres?.map((g) => g.genre).join() === "House,Techno", "only this year's attended shows count (not last year, not planned)");

  w = yearlyWrapped(diary([{ id: "1", date: "2026-01-01", seen: ["H1", "U1", "U2", "U3", "U4"] }]), 2026);
  ok(w.topGenres === null, "mostly unknown genres → no Top Genres slide, nothing made up");

  const r2 = rankGenres([]);
  ok(r2.top.length === 0 && r2.sets === 0, "no shows → empty ranking");

  console.log(fails ? `${fails} FAILED` : "ALL PASSED");
  process.exit(fails ? 1 : 0);
}

void main();
