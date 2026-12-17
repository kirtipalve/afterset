/**
 * Genre lookup for one artist. Server only.
 *
 * 1. MusicBrainz (primary). The artist is identified, in order, by: a MusicBrainz id already
 *    stored; the artist MusicBrainz links to the stored Spotify id; or a search where exactly one
 *    result has the same name. Two artists with the same name and nothing to tell them apart
 *    means no match, rather than a guess. Curated genres are used first, then tags.
 * 2. Last.fm artist.getTopTags (fallback, only when LASTFM_API_KEY is set), when MusicBrainz has
 *    no match or no recognisable genre. By MusicBrainz id when known, else by exact name.
 * 3. Otherwise Unknown.
 *
 * MusicBrainz allows one request a second per client; calls are spaced to stay under that.
 * Service failures throw GenreLookupError so the caller retries later instead of storing Unknown.
 * Nothing here is ever called during Wrapped playback: results are cached on the artist.
 */
import { keepTags, normalizeGenre, sameArtistName, type GenreResult, type Tag } from "@/lib/genres";

export class GenreLookupError extends Error {
  constructor(message: string, readonly retryAfter = 60) {
    super(message);
  }
}

export interface LookupDeps {
  fetch: typeof fetch;
  sleep: (ms: number) => Promise<void>;
  now: () => number;
  lastfmKey?: string;
  userAgent: string;
}

const MB = "https://musicbrainz.org/ws/2";
const MB_GAP_MS = 1100;
let lastMb = 0;

export function defaultDeps(): LookupDeps {
  return {
    fetch: (...a) => fetch(...a),
    sleep: (ms) => new Promise((r) => setTimeout(r, ms)),
    now: () => Date.now(),
    lastfmKey: process.env.LASTFM_API_KEY || undefined,
    // MusicBrainz asks for an identifying User-Agent; set MUSICBRAINZ_USER_AGENT to add contact details
    userAgent: process.env.MUSICBRAINZ_USER_AGENT || "Afterset/1.0",
  };
}

/** Test hook: forget the spacing between MusicBrainz calls. */
export function resetThrottle() {
  lastMb = 0;
}

async function mb<T>(path: string, d: LookupDeps): Promise<T | null> {
  const wait = lastMb + MB_GAP_MS - d.now();
  if (wait > 0) await d.sleep(wait);
  lastMb = d.now();
  let res: Response;
  try {
    res = await d.fetch(`${MB}${path}${path.includes("?") ? "&" : "?"}fmt=json`, { headers: { "User-Agent": d.userAgent, Accept: "application/json" } });
  } catch {
    throw new GenreLookupError("MusicBrainz unreachable");
  }
  if (res.status === 404) return null;
  if (res.status === 503 || res.status === 429) throw new GenreLookupError("MusicBrainz busy", Number(res.headers.get("retry-after")) || 60);
  if (!res.ok) throw new GenreLookupError(`MusicBrainz error ${res.status}`);
  return (await res.json()) as T;
}

interface MbArtist { id: string; name: string; score?: number; aliases?: { name: string }[]; genres?: Tag[]; tags?: Tag[] }

/** The MusicBrainz id for an artist, or null when it can't be identified with confidence. */
export async function identify(name: string, ids: { musicbrainz?: string; spotify?: string }, d: LookupDeps): Promise<string | null> {
  if (ids.musicbrainz) return ids.musicbrainz;
  if (ids.spotify && /^[A-Za-z0-9]{10,40}$/.test(ids.spotify)) {
    const url = await mb<{ relations?: { artist?: MbArtist }[] }>(`/url?resource=${encodeURIComponent(`https://open.spotify.com/artist/${ids.spotify}`)}&inc=artist-rels`, d);
    const linked = new Set((url?.relations ?? []).flatMap((r) => (r.artist ? [r.artist.id] : [])));
    if (linked.size === 1) return [...linked][0];
  }
  const q = name.replace(/["\\]/g, " ").trim();
  if (!q) return null;
  const found = await mb<{ artists?: MbArtist[] }>(`/artist?query=${encodeURIComponent(`artist:"${q}"`)}&limit=10`, d);
  const exact = (found?.artists ?? []).filter((a) => sameArtistName(a.name, name));
  if (exact.length === 1) return exact[0].id;
  if (exact.length > 1) return null; // namesakes: not safe to pick one
  // No exact name: accept a single result whose alias is an exact match
  const alias = (found?.artists ?? []).filter((a) => (a.aliases ?? []).some((x) => sameArtistName(x.name, name)));
  return alias.length === 1 ? alias[0].id : null;
}

async function lastfmTags(name: string, mbid: string | null, d: LookupDeps): Promise<Tag[]> {
  if (!d.lastfmKey) return [];
  const by = mbid ? `mbid=${encodeURIComponent(mbid)}` : `artist=${encodeURIComponent(name)}&autocorrect=0`;
  let res: Response;
  try {
    res = await d.fetch(`https://ws.audioscrobbler.com/2.0/?method=artist.gettoptags&${by}&api_key=${encodeURIComponent(d.lastfmKey)}&format=json`, { headers: { "User-Agent": d.userAgent } });
  } catch {
    return []; // the fallback failing leaves the artist Unknown for now; it's tried again later
  }
  if (!res.ok) return [];
  const j = (await res.json().catch(() => null)) as { toptags?: { tag?: { name: string; count: number }[] }; error?: number } | null;
  // Last.fm counts are 0-100 relative weights; drop the long tail of one-off tags
  return (j?.toptags?.tag ?? []).filter((t) => t.count >= 10).slice(0, 15).map((t) => ({ name: t.name, count: t.count }));
}

export async function lookupGenre(artist: { name: string; spotifyId?: string; musicbrainzId?: string }, d: LookupDeps = defaultDeps()): Promise<GenreResult> {
  const mbid = await identify(artist.name, { musicbrainz: artist.musicbrainzId, spotify: artist.spotifyId }, d);
  if (mbid) {
    const a = await mb<MbArtist>(`/artist/${encodeURIComponent(mbid)}?inc=genres+tags`, d);
    for (const tags of [a?.genres ?? [], a?.tags ?? []]) {
      const genre = normalizeGenre(tags);
      if (genre) return { genre, tags: keepTags(tags), source: "musicbrainz", musicbrainzId: mbid };
    }
  }
  const lf = await lastfmTags(artist.name, mbid, d);
  const genre = normalizeGenre(lf);
  if (genre) return { genre, tags: keepTags(lf), source: "lastfm", ...(mbid ? { musicbrainzId: mbid } : {}) };
  return { genre: "Unknown", tags: [], source: "none", ...(mbid ? { musicbrainzId: mbid } : {}) };
}
