/* Checks that the demo library produces the headline numbers through the real stats engine. */
import { buildSeedLibrary } from "../src/lib/seed";
import { musicDna } from "../src/lib/insights";
import { computeStats } from "../src/lib/stats";

const lib = buildSeedLibrary();
const s = computeStats(lib);
const expect: Record<string, [number, number]> = {
  events: [s.totalEvents, 32],
  uniqueArtists: [s.uniqueArtists, 47],
  festivals: [s.festivals, 8],
  cities: [s.cities.length, 12],
  countries: [s.countries.length, 6],
};
let ok = true;
for (const [k, [got, want]] of Object.entries(expect)) {
  const pass = got === want;
  ok &&= pass;
  console.log(`${pass ? "✓" : "✗"} ${k}: ${got}${pass ? "" : ` (expected ${want})`}`);
}
console.log("most seen:", s.mostSeenArtist?.item.name, s.mostSeenArtist?.count, "| runner-up:", s.topArtists[1]?.item.name, s.topArtists[1]?.count);
console.log("busiest month:", s.busiestMonth, "| venue:", s.favouriteVenue?.item.name, s.favouriteVenue?.count);
console.log("companion:", s.topCompanion?.item.name, s.topCompanion?.count, "| music DNA:", musicDna(lib).archetype?.name);
console.log("genres:", s.genres.map((g) => `${g.genre} ${Math.round(g.share * 100)}%`).join(", "));
console.log("years:", s.years.map((y) => `${y.year}:${y.events}`).join(" "));
const y = computeStats(lib, 2026);
console.log("2026:", y.totalEvents, "events,", y.uniqueArtists, "artists,", y.cities.length, "cities, busiest", y.busiestMonth, musicDna(lib, 2026).archetype?.name, "first-timers", y.firstTimers.length);
console.log("est:", s.est);
process.exit(ok ? 0 : 1);
