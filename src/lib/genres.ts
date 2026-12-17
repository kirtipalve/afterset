/**
 * Artist genres: turning external tags (MusicBrainz, Last.fm) into Afterset's genre categories,
 * deciding which artists still need a lookup, and ranking a year's genres for Wrapped.
 *
 * No network here, so everything can be tested directly. Lookups live in lib/server/genres.ts.
 */
import { isNamedGenre, type Artist, type Entry, type Genre, type GenreSource } from "./types";

export interface Tag {
  name: string;
  /** Votes for the tag at the source; higher is more relevant. */
  count?: number;
}

/**
 * Tag rules, most specific first: the first rule a tag matches decides its genre. Words are
 * matched whole ("house" matches "deep house", not "warehouse"). Rules for genres outside the
 * categories map to Other, which is a real answer, unlike a tag that matches nothing.
 */
const RULES: [RegExp, Genre][] = [
  [/\bmelodic (techno|house)\b|\bafterlife\b|\bindie dance\b|\borganic house\b|\bprogressive house\b/, "Melodic Techno"],
  [/\b(techno|minimal|acid|industrial techno|hard techno|electro)\b/, "Techno"],
  [/\b(house|garage|nu disco|nu-disco|disco house|amapiano|afro house)\b/, "House"],
  [/\b(drum (and|&|n) bass|dnb|d&b|dubstep|bass music|riddim|jungle|breakbeat|breaks|future bass|uk bass|grime)\b/, "Bass"],
  [/\b(indietronica|electronica|indie electronic|downtempo|chillwave|idm|synthwave|electropop|ambient|trip hop|trip-hop|leftfield)\b/, "Indie Electronic"],
  [/\b(hip hop|hip-hop|rap|trap|drill|r&b|rnb|r and b|contemporary r&b|neo soul|neo-soul)\b/, "Hip-Hop & R&B"],
  [/\b(soul|funk|disco|motown|boogie)\b/, "Soul & Funk"],
  [/\b(indie|alternative|alt|rock|punk|post-punk|shoegaze|grunge|emo|dream pop|britpop|new wave|garage rock)\b/, "Indie / Alt"],
  [/\b(pop|k-pop|kpop|j-pop|dance-pop|dance pop|synth-pop|synthpop|teen pop|bubblegum)\b/, "Pop"],
  [/\b(edm|big room|electro house|trance|hardstyle|hardcore|eurodance)\b/, "Other"],
  [/\b(jazz|classical|country|metal|folk|reggae|reggaeton|latin|bollywood|filmi|blues|gospel|world|soundtrack|opera|ska|bluegrass|cumbia|salsa|afrobeats?|dancehall|carnatic|hindustani|qawwali|bhangra)\b/, "Other"],
];

/** The Afterset genre for one tag, or null when the tag isn't a genre we recognise. */
export function genreForTag(tag: string): Genre | null {
  const t = tag.toLowerCase().replace(/\s+/g, " ").trim();
  for (const [re, g] of RULES) if (re.test(t)) return g;
  return null;
}

/**
 * The primary genre for a set of tags: each recognised tag votes with its count (at least 1),
 * and the genre with most votes wins. Ties go to the genre of the highest-ranked tag. Null when no
 * tag is recognised. Named genres beat Other when both have votes, so "house, edm" stays House.
 */
export function normalizeGenre(tags: Tag[]): Genre | null {
  const votes = new Map<Genre, { v: number; first: number }>();
  tags.forEach((t, i) => {
    const g = genreForTag(t.name);
    if (!g) return;
    const cur = votes.get(g) ?? { v: 0, first: i };
    cur.v += Math.max(1, t.count ?? 1);
    votes.set(g, cur);
  });
  const ranked = [...votes.entries()].sort((a, b) => Number(isNamedGenre(b[0])) - Number(isNamedGenre(a[0])) || b[1].v - a[1].v || a[1].first - b[1].first);
  return ranked[0]?.[0] ?? null;
}

/** Tags sorted by relevance (count, then source order), trimmed for storage. */
export function keepTags(tags: Tag[], max = 8): string[] {
  return tags
    .map((t, i) => ({ ...t, i }))
    .sort((a, b) => (b.count ?? 0) - (a.count ?? 0) || a.i - b.i)
    .map((t) => t.name.toLowerCase().trim())
    .filter((t, i, all) => t && all.indexOf(t) === i)
    .slice(0, max);
}

/** How long before an artist with no genre found is looked up again. */
export const GENRE_RETRY_DAYS = 30;

/**
 * Whether an artist should be looked up. Never one the user corrected. Genres from before
 * automatic lookup are kept when they're a named genre (someone chose them); "Other" and
 * "Unknown" from then are looked up. Misses are retried after GENRE_RETRY_DAYS.
 */
export function needsGenre(a: Artist, now = Date.now()): boolean {
  if (a.genreSource === "user" || a.genreSource === "musicbrainz" || a.genreSource === "lastfm") return false;
  if (a.genreSource === "none") return !a.genreCheckedAt || now - Date.parse(a.genreCheckedAt) > GENRE_RETRY_DAYS * 86_400_000;
  return !isNamedGenre(a.genre);
}

export interface GenreResult {
  genre: Genre;
  tags: string[];
  source: Exclude<GenreSource, "user">;
  musicbrainzId?: string;
}

/**
 * Applies a lookup result to an artist. Returns the artist unchanged if the user has corrected
 * its genre since the lookup started: an API answer never overwrites a correction.
 */
export function applyGenre(a: Artist, r: GenreResult, at = new Date().toISOString()): Artist {
  if (a.genreSource === "user") return a;
  return {
    ...a,
    genre: r.genre,
    genreTags: r.tags,
    genreSource: r.source,
    genreCheckedAt: at,
    ...(r.musicbrainzId && !a.externalIds?.musicbrainz ? { externalIds: { ...a.externalIds, musicbrainz: r.musicbrainzId } } : {}),
  };
}

/** A correction by the user: kept from now on, whatever the lookups say. */
export function correctGenre(a: Artist, genre: Genre): Artist {
  return { ...a, genre, genreSource: "user", genreCheckedAt: new Date().toISOString() };
}

export interface GenreRank {
  genre: Genre;
  /** Attended sets: one per artist per show. */
  count: number;
}

/**
 * Genres ranked by attended sets in the given entries (pass one year's). One per artist per show:
 * the same artist at three shows counts three times, five artists at one festival count five.
 * Only artists you marked as seen count, never the rest of a lineup. Unknown and Other are left
 * out. Ties are alphabetical.
 */
export function rankGenres(entries: Entry[], max = 5): { top: GenreRank[]; known: number; sets: number } {
  const counts = new Map<Genre, number>();
  let sets = 0, known = 0;
  for (const e of entries) {
    const seen = [...new Map(e.artists.map((a) => [a.id, a])).values()];
    for (const a of seen) {
      sets++;
      if (!isNamedGenre(a.genre)) continue;
      known++;
      counts.set(a.genre, (counts.get(a.genre) ?? 0) + 1);
    }
  }
  const top = [...counts.entries()]
    .map(([genre, count]) => ({ genre, count }))
    .sort((a, b) => b.count - a.count || a.genre.localeCompare(b.genre))
    .slice(0, max);
  return { top, known, sets };
}

/** Enough genre information for a ranking: at least 3 sets with a genre, and at least half of all sets. */
export function genresReliable(known: number, sets: number) {
  return known >= 3 && known / Math.max(1, sets) >= 0.5;
}

/** Same artist name, ignoring case, accents, punctuation and "&" vs "and". */
export const sameArtistName = (a: string, b: string) => {
  const k = (s: string) => s.normalize("NFKD").toLowerCase().replace(/&/g, "and").replace(/[^\p{L}\p{N}]+/gu, "");
  return k(a) !== "" && k(a) === k(b);
};
