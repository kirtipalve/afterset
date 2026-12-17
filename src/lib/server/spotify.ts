/**
 * Spotify artist search. Server only: the client secret never reaches the browser.
 *
 * - Uses the Client Credentials flow (an app token, no user sign-in). The token is cached
 *   until shortly before it expires, and concurrent requests share one token fetch.
 * - Only artist search is used: ids, names and profile images.
 * - Spotify caps search at 10 results. A 429 is honoured via Retry-After: no calls are
 *   made until it passes. If Spotify refuses the app (bad keys, or the app isn't allowed
 *   to call search), search is paused for a while instead of retrying on every keystroke.
 * - Every failure is reported to the caller, who falls back to the person's own artists
 *   and manual entry. Logging a show never depends on Spotify.
 */

const TOKEN_URL = "https://accounts.spotify.com/api/token";
const SEARCH_URL = "https://api.spotify.com/v1/search";
const RESULTS = 8; // Spotify allows at most 10
const CACHE_MS = 10 * 60 * 1000;
const CACHE_MAX = 500;
const PAUSE_WHEN_REFUSED_MS = 10 * 60 * 1000;
const TIMEOUT_MS = 5000;

export interface SpotifyArtist {
  spotifyId: string;
  name: string;
  /** A small profile image (Spotify CDN), if the artist has one. */
  imageUrl?: string;
  /** The largest profile image, for covers. */
  largeImageUrl?: string;
  url: string;
}

export class SpotifyError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly retryAfter?: number,
  ) {
    super(message);
  }
}

export const spotifyConfigured = () => Boolean(process.env.SPOTIFY_CLIENT_ID && process.env.SPOTIFY_CLIENT_SECRET);

let token: { value: string; expires: number } | null = null;
let tokenRequest: Promise<string> | null = null;
/** No calls to Spotify before this time (rate limit or refused app). */
let pausedUntil = 0;
let pauseReason = "";
const cache = new Map<string, { at: number; artists: SpotifyArtist[] }>();

function pause(ms: number, reason: string) {
  pausedUntil = Math.max(pausedUntil, Date.now() + ms);
  pauseReason = reason;
}

function retryAfterSeconds(res: Response) {
  const n = Number(res.headers.get("retry-after"));
  return Number.isFinite(n) && n > 0 ? Math.min(n, 3600) : 30;
}

async function getToken(): Promise<string> {
  if (token && Date.now() < token.expires) return token.value;
  if (tokenRequest) return tokenRequest;
  tokenRequest = (async () => {
    const id = process.env.SPOTIFY_CLIENT_ID;
    const secret = process.env.SPOTIFY_CLIENT_SECRET;
    if (!id || !secret) throw new SpotifyError("Spotify is not configured", 503);
    const res = await fetch(TOKEN_URL, {
      method: "POST",
      headers: { Authorization: `Basic ${Buffer.from(`${id}:${secret}`).toString("base64")}`, "Content-Type": "application/x-www-form-urlencoded" },
      body: "grant_type=client_credentials",
      cache: "no-store",
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (res.status === 429) {
      const s = retryAfterSeconds(res);
      pause(s * 1000, "busy");
      throw new SpotifyError("Spotify is busy. Try again in a moment.", 429, s);
    }
    if (!res.ok) {
      // 400/401: wrong keys or the app was refused. Don't hammer the token endpoint.
      pause(PAUSE_WHEN_REFUSED_MS, "refused");
      throw new SpotifyError("Spotify didn't accept this app's credentials.", 503);
    }
    const body = (await res.json()) as { access_token: string; expires_in: number };
    token = { value: body.access_token, expires: Date.now() + Math.max(60, body.expires_in - 60) * 1000 };
    return token.value;
  })().finally(() => {
    tokenRequest = null;
  });
  return tokenRequest;
}

interface RawArtist {
  id: string;
  name: string;
  images?: { url: string; width: number | null; height: number | null }[];
  external_urls?: { spotify?: string };
}

/** The smallest image that is still at least 64px, else the smallest there is. */
function pickImage(images: RawArtist["images"]) {
  if (!images?.length) return undefined;
  const sorted = [...images].sort((a, b) => (a.width ?? 0) - (b.width ?? 0));
  return (sorted.find((i) => (i.width ?? 0) >= 64) ?? sorted[0]).url;
}

/** The largest image there is. */
function pickLarge(images: RawArtist["images"]) {
  if (!images?.length) return undefined;
  return [...images].sort((a, b) => (b.width ?? 0) - (a.width ?? 0))[0].url;
}

/** Names compared without case, spaces or punctuation ("BUNT." and "Bunt" match). */
export const sameName = (a: string, b: string) => {
  const k = (s: string) => s.normalize("NFKD").toLowerCase().replace(/&/g, "and").replace(/[^\p{L}\p{N}]+/gu, "");
  return k(a) !== "" && k(a) === k(b);
};

/**
 * The Spotify artist for a name in someone's diary: the one with that Spotify id if known,
 * else the most popular result whose name matches exactly. No match means no photo, rather than a guess.
 */
export async function matchArtist(name: string, spotifyId?: string): Promise<SpotifyArtist | null> {
  const results = await searchArtists(name);
  return (spotifyId && results.find((a) => a.spotifyId === spotifyId)) || results.find((a) => sameName(a.name, name)) || null;
}

export async function searchArtists(query: string): Promise<SpotifyArtist[]> {
  const q = query.trim().replace(/\s+/g, " ").slice(0, 100);
  if (q.length < 2) return [];
  const key = q.toLowerCase();
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < CACHE_MS) return hit.artists;
  if (Date.now() < pausedUntil) {
    const s = Math.ceil((pausedUntil - Date.now()) / 1000);
    throw pauseReason === "busy" ? new SpotifyError("Spotify is busy. Try again in a moment.", 429, s) : new SpotifyError("Spotify search is unavailable right now.", 503, s);
  }

  const call = async (bearer: string) =>
    fetch(`${SEARCH_URL}?${new URLSearchParams({ q, type: "artist", limit: String(RESULTS) })}`, {
      headers: { Authorization: `Bearer ${bearer}`, Accept: "application/json" },
      cache: "no-store",
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });

  let res = await call(await getToken());
  if (res.status === 401) {
    // Token expired or revoked early: get a fresh one once.
    token = null;
    res = await call(await getToken());
  }
  if (res.status === 429) {
    const s = retryAfterSeconds(res);
    pause(s * 1000, "busy");
    throw new SpotifyError("Spotify is busy. Try again in a moment.", 429, s);
  }
  if (res.status === 401 || res.status === 403) {
    // The app isn't allowed to search (for example, its access tier). Pause rather than retry each keystroke.
    pause(PAUSE_WHEN_REFUSED_MS, "refused");
    throw new SpotifyError("Spotify search isn't available for this app.", 503);
  }
  if (!res.ok) throw new SpotifyError(`Spotify error ${res.status}`, 502);

  const body = (await res.json()) as { artists?: { items?: (RawArtist | null)[] } };
  const artists: SpotifyArtist[] = (body.artists?.items ?? [])
    .filter((a): a is RawArtist => !!a?.id && !!a.name)
    .map((a) => ({ spotifyId: a.id, name: a.name, imageUrl: pickImage(a.images), largeImageUrl: pickLarge(a.images), url: a.external_urls?.spotify ?? `https://open.spotify.com/artist/${a.id}` }));

  if (cache.size >= CACHE_MAX) cache.delete(cache.keys().next().value!);
  cache.set(key, { at: Date.now(), artists });
  return artists;
}
