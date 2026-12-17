/* Checks Wrapped's yearly numbers on the sample diary and on small hand-built diaries with edge cases. */
import { buildSeedLibrary } from "../src/lib/seed";
import { getFacts } from "../src/lib/insights";
import { yearlyWrapped } from "../src/lib/wrapped";
import type { Artist, Attendance, EventType, Genre, Library, MusicEvent, Performance, Photo, Review } from "../src/lib/types";

let fails = 0;
const ok = (c: boolean, m: string) => {
  console.log(`${c ? "✓" : "✗"} ${m}`);
  if (!c) fails++;
};

type Show = { id: string; name?: string; date: string; city?: string; type?: EventType; artists: string[]; rating?: number; liked?: boolean; photos?: number; fits?: number; seeded?: number; status?: "attended" | "planned" };
const genreOf: Record<string, Genre> = {};
function diary(shows: Show[]): Library {
  const seed = buildSeedLibrary();
  const artists = new Map<string, Artist>();
  const events: MusicEvent[] = [], performances: Performance[] = [], attendances: Attendance[] = [], reviews: Review[] = [], photos: Photo[] = [];
  for (const s of shows) {
    const city = s.city ?? "London";
    events.push({ id: `e-${s.id}`, name: s.name ?? s.artists[0], type: s.type ?? "concert", place: { city, country: "United Kingdom", countryCode: "GB", lat: 51.5, lng: -0.12 }, startDate: s.date, hue: 1, source: "manual" });
    const pids = s.artists.map((name, i) => {
      if (!artists.has(name)) artists.set(name, { id: `ar-${name}`, name, genre: genreOf[name] ?? "Other", hue: 1 });
      const p = { id: `p-${s.id}-${i}`, eventId: `e-${s.id}`, artistId: `ar-${name}`, isHeadliner: i === 0 };
      performances.push(p);
      return p.id;
    });
    attendances.push({ id: `a-${s.id}`, userId: seed.user.id, eventId: `e-${s.id}`, status: s.status ?? "attended", performanceIds: pids, friendIds: [], createdAt: `${s.date}T23:00:00Z`, liked: s.liked });
    if (s.rating) reviews.push({ id: `r-${s.id}`, attendanceId: `a-${s.id}`, rating: s.rating, createdAt: s.date });
    for (let i = 0; i < (s.photos ?? 0); i++) photos.push({ id: `ph-${s.id}-${i}`, attendanceId: `a-${s.id}`, url: `https://x.test/${s.id}-${i}.jpg` });
    for (let i = 0; i < (s.fits ?? 0); i++) photos.push({ id: `fit-${s.id}-${i}`, attendanceId: `a-${s.id}`, url: `https://x.test/fit-${s.id}-${i}.jpg`, kind: "fit" });
    for (let i = 0; i < (s.seeded ?? 0); i++) photos.push({ id: `art-${s.id}-${i}`, attendanceId: `a-${s.id}`, artSeed: i });
  }
  return { ...seed, artists: [...artists.values()], venues: [], events, performances, attendances, reviews, photos, friends: [], bucketList: [], favourites: [], lists: [] };
}

console.log("-- sample diary");
const seed = buildSeedLibrary();
for (const y of [2024, 2025, 2026]) {
  const w = yearlyWrapped(seed, y);
  const f = getFacts(seed, y);
  ok(w.shows === f.shows && w.shows === f.entries.length, `${y}: ${w.shows} shows, same as Stats`);
  ok(w.festivals.length === f.festivals.length, `${y}: ${w.festivals.length} festival editions, each counted once`);
  ok(!w.crowd && !w.fits, `${y}: generated sample art is never used as crowd or fit photos`);
  ok(w.lineup.length === f.artists.length && w.lineup.every((a, i) => i === 0 || w.lineup[i - 1].count >= a.count), `${y}: lineup has every artist, most seen first`);
}

console.log("-- one show, no photos, no rating");
let w = yearlyWrapped(diary([{ id: "1", date: "2026-05-02", artists: ["Solo"] }]), 2026);
ok(w.shows === 1 && !w.crowd && !w.fits && !w.night && !w.genres && !w.breakdown, "only what one show supports");
ok(!w.dna.ready, "Music DNA not claimed from one show");
ok(w.months?.busiest.join() === "4" && w.months.max === 1, "busiest month is May");
ok(w.firstLoggedYear && w.newArtists.length === 1, "first logged year: the artist is new to the diary");

console.log("-- photos: balanced across shows, fits kept apart");
w = yearlyWrapped(diary([
  { id: "a", date: "2026-03-01", artists: ["A"], photos: 30, fits: 2 },
  { id: "b", date: "2026-04-01", artists: ["B"], photos: 1, fits: 1, seeded: 3 },
  { id: "c", date: "2026-05-01", artists: ["C"] },
]), 2026);
ok(w.crowd?.total === 31 && w.crowd.shows === 2, "31 uploaded show photos across 2 shows (seeded art left out)");
ok(w.crowd?.photos.length === 12, "contact sheet capped at 12 (a whole grid)");
ok(w.crowd?.photos.some((p) => p.attendanceId === "a-b") ?? false, "the show with one photo still gets its frame");
ok(!w.crowd?.photos.some((p) => p.id.startsWith("fit-")), "no fit photos on the crowd sheet");
ok(w.fits?.photos.length === 3 && w.fits.shows === 2, "3 fit photos from 2 shows: fits slide on");
ok(w.fits?.photos.every((p) => p.id.startsWith("fit-")) ?? false, "fits slide uses only Fit Check photos");
w = yearlyWrapped(diary([{ id: "a", date: "2026-03-01", artists: ["A"], photos: 2, fits: 2 }]), 2026);
ok(!w.fits, "2 fit photos: fits slide off");

console.log("-- festivals, repeats, year edges");
w = yearlyWrapped(diary([
  { id: "f1", name: "Coachella 2025", date: "2025-04-12", type: "festival", artists: ["X", "Y"] },
  { id: "f2", name: "Coachella 2026", date: "2026-04-11", type: "festival", artists: ["X", "Z", "X"] },
  { id: "c1", date: "2026-12-31", artists: ["X"], rating: 4 },
  { id: "c2", date: "2027-01-01", artists: ["X"], rating: 5 },
  { id: "p1", date: "2026-11-01", artists: ["Q"], status: "planned" },
]), 2026);
ok(w.shows === 2, "New Year's Eve counts in 2026; 1 January doesn't; planned shows don't count");
ok(w.festivals.length === 1 && w.festivals[0].repeat && w.festivals[0].brand === "Coachella", "Coachella 2026 is a repeat of the Coachella brand");
ok(w.lineup[0].artist.name === "X" && w.lineup[0].count === 2, "X seen twice this year (the festival counts once even with two X sets)");
ok(w.newArtists.map((a) => a.name).join() === "Z", "only Z is new: X was logged in 2025");
ok(w.night?.entry.attendance.id === "a-c1" && w.night.rating === 4, "night of the year is the rated show in this year");
ok(w.breakdown?.map((b) => `${b.label}:${b.count}`).join() === "Concert:1,Festival:1", "breakdown by type");

console.log("-- ties and favourites");
w = yearlyWrapped(diary([
  { id: "1", date: "2026-06-01", artists: ["A"] }, { id: "2", date: "2026-06-20", artists: ["B"] },
  { id: "3", date: "2026-08-01", artists: ["C"], liked: true }, { id: "4", date: "2026-08-30", artists: ["D"] },
]), 2026);
ok(w.months?.label === "June and August" && w.months.busiest.length === 2, "tied months are both named");
ok(w.night?.entry.attendance.id === "a-3" && w.night.liked && !w.night.rating, "no ratings: the hearted show is the night");
w = yearlyWrapped(diary([{ id: "1", date: "2026-06-01", artists: ["A"] }, { id: "2", date: "2026-07-01", artists: ["A"] }]), 2026);
ok(!w.night, "no rating and no heart: no night of the year (never guessed from counts)");

console.log("-- genres");
Object.assign(genreOf, { H1: "House", H2: "House", H3: "House", T1: "Techno", T2: "Techno", P1: "Pop" });
w = yearlyWrapped(diary(["H1", "H2", "H3", "T1", "T2", "P1", "U1"].map((a, i) => ({ id: `g${i}`, date: `2026-0${(i % 9) + 1}-10`, artists: [a] }))), 2026);
ok(w.genres?.slices[0].genre === "House" && w.genres.knownSets === 6 && w.genres.unknownSets === 1, "House leads; 6 sets with a genre, 1 unknown");
ok(Math.abs((w.genres?.slices.reduce((s, g) => s + g.share, 0) ?? 0) - 1) < 1e-9, "shares are of known-genre sets and add up to 100%");
w = yearlyWrapped(diary(["U1", "U2", "U3", "U4", "H1"].map((a, i) => ({ id: `u${i}`, date: `2026-0${i + 1}-10`, artists: [a] }))), 2026);
ok(!w.genres, "mostly unknown genres: no genre slide");

console.log(fails ? `${fails} FAILED` : "ALL PASSED");
process.exit(fails ? 1 : 0);
