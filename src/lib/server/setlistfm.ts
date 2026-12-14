/**
 * setlist.fm client. Server only: the API key never reaches the browser.
 *
 * - Every setlist is one artist at one venue on one date. A "show" in Afterset
 *   is all setlists at the same venue on the same date, so festivals group up.
 * - Songs are ignored: Afterset logs shows and sets, not setlists.
 * - Limits are 2 requests a second and 1,440 a day, so calls are spaced out
 *   and responses cached in memory.
 */

const BASE = "https://api.setlist.fm/rest/1.0";
const TTL = 24 * 60 * 60 * 1000;
const GAP_MS = 600;

export interface SfmVenue {
  id: string;
  name: string;
  city: string;
  country: string;
  countryCode: string;
  lat: number;
  lng: number;
}

export interface SfmShow {
  /** venueId + date, stable across searches */
  id: string;
  date: string; // YYYY-MM-DD
  sfmDate: string; // DD-MM-YYYY, as setlist.fm wants it back
  venue: SfmVenue;
  artists: { mbid: string; name: string }[];
  tour?: string;
  url?: string;
}

export class SetlistFmError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
  }
}

const cache = new Map<string, { at: number; data: unknown }>();
let last = 0;
let chain: Promise<unknown> = Promise.resolve();

export const setlistFmConfigured = () => Boolean(process.env.SETLISTFM_API_KEY);

async function get<T>(path: string, params: Record<string, string>): Promise<T | null> {
  const key = process.env.SETLISTFM_API_KEY;
  if (!key) throw new SetlistFmError("setlist.fm is not configured", 503);
  const qs = new URLSearchParams(params).toString();
  const url = `${BASE}${path}?${qs}`;
  const hit = cache.get(url);
  if (hit && Date.now() - hit.at < TTL) return hit.data as T | null;

  // Queue calls so they are at least GAP_MS apart
  const run = chain.then(async () => {
    const wait = last + GAP_MS - Date.now();
    if (wait > 0) await new Promise((r) => setTimeout(r, wait));
    last = Date.now();
    return fetch(url, { headers: { "x-api-key": key, Accept: "application/json", "Accept-Language": "en" }, cache: "no-store" });
  });
  chain = run.catch(() => undefined);
  const res = await run;

  if (res.status === 404) {
    cache.set(url, { at: Date.now(), data: null });
    return null;
  }
  if (res.status === 403 || res.status === 429) throw new SetlistFmError("setlist.fm is busy. Try again in a moment.", 429);
  if (!res.ok) throw new SetlistFmError(`setlist.fm error ${res.status}`, 502);
  const data = (await res.json()) as T;
  cache.set(url, { at: Date.now(), data });
  return data;
}

interface RawSetlist {
  eventDate: string;
  artist: { mbid: string; name: string };
  venue: { id: string; name: string; city: { name: string; state?: string; coords?: { lat: number; long: number }; country: { code: string; name: string } } };
  tour?: { name: string };
  url?: string;
}

interface RawPage {
  setlist?: RawSetlist[];
  total: number;
}

const toIso = (d: string) => {
  const [dd, mm, yyyy] = d.split("-");
  return `${yyyy}-${mm}-${dd}`;
};

function group(setlists: RawSetlist[]): SfmShow[] {
  const shows = new Map<string, SfmShow>();
  for (const s of setlists) {
    const id = `${s.venue.id}-${s.eventDate}`;
    let show = shows.get(id);
    if (!show) {
      const c = s.venue.city;
      show = {
        id,
        date: toIso(s.eventDate),
        sfmDate: s.eventDate,
        venue: { id: s.venue.id, name: s.venue.name, city: c.name, country: c.country.name, countryCode: c.country.code, lat: c.coords?.lat ?? 0, lng: c.coords?.long ?? 0 },
        artists: [],
        tour: s.tour?.name,
        url: s.url,
      };
      shows.set(id, show);
    }
    if (!show.artists.some((a) => a.mbid === s.artist.mbid)) show.artists.push({ mbid: s.artist.mbid, name: s.artist.name });
  }
  return [...shows.values()];
}

const COUNTRIES: Record<string, string> = {
  india: "IN", "united states": "US", usa: "US", us: "US", america: "US", "united kingdom": "GB", uk: "GB", england: "GB", scotland: "GB", wales: "GB",
  ireland: "IE", canada: "CA", mexico: "MX", brazil: "BR", argentina: "AR", chile: "CL", colombia: "CO", peru: "PE", australia: "AU", "new zealand": "NZ",
  germany: "DE", france: "FR", spain: "ES", portugal: "PT", italy: "IT", netherlands: "NL", holland: "NL", belgium: "BE", switzerland: "CH", austria: "AT",
  denmark: "DK", sweden: "SE", norway: "NO", finland: "FI", iceland: "IS", poland: "PL", czechia: "CZ", "czech republic": "CZ", hungary: "HU", croatia: "HR",
  serbia: "RS", romania: "RO", greece: "GR", turkey: "TR", georgia: "GE", israel: "IL", uae: "AE", "united arab emirates": "AE", dubai: "AE", "saudi arabia": "SA",
  egypt: "EG", morocco: "MA", "south africa": "ZA", nigeria: "NG", kenya: "KE", japan: "JP", "south korea": "KR", korea: "KR", china: "CN", "hong kong": "HK",
  taiwan: "TW", singapore: "SG", thailand: "TH", indonesia: "ID", philippines: "PH", malaysia: "MY", vietnam: "VN",
};

/** Cities we know, so "fred again mumbai" splits into artist + city without a wasted call. */
const KNOWN_CITIES = new Set(
  ["mumbai", "bombay", "delhi", "new delhi", "gurgaon", "gurugram", "bangalore", "bengaluru", "pune", "goa", "hyderabad", "chennai", "kolkata",
   "london", "manchester", "glasgow", "dublin", "paris", "berlin", "amsterdam", "barcelona", "madrid", "lisbon", "ibiza", "milan", "rome", "brussels", "boom",
   "copenhagen", "stockholm", "oslo", "vienna", "prague", "budapest", "warsaw", "tbilisi", "istanbul", "tel aviv",
   "new york", "brooklyn", "los angeles", "chicago", "las vegas", "miami", "san francisco", "austin", "seattle", "george", "indio", "denver", "boston", "toronto", "montreal",
   "mexico city", "sao paulo", "buenos aires", "sydney", "melbourne", "tokyo", "seoul", "singapore", "bangkok", "dubai", "cape town"].map((c) => c),
);

export interface ShowQuery {
  artist: string;
  year?: string;
  city?: string;
  countryCode?: string;
  place?: string;
}

/**
 * Reads "artist [in] [place] [year]" in any of those orders' usual forms:
 * "odesza 2023", "fred again india", "fred again in mumbai 2026".
 */
export function parseQuery(raw: string): ShowQuery {
  let words = raw.trim().toLowerCase().split(/\s+/).filter(Boolean);
  let year: string | undefined;
  words = words.filter((w) => (/^(19|20)\d{2}$/.test(w) && !year ? ((year = w), false) : true));
  // Longest trailing match first: "united states", "new york", then single words
  for (const n of [3, 2, 1]) {
    if (words.length <= n) continue;
    const tail = words.slice(-n).join(" ");
    const code = COUNTRIES[tail];
    const city = KNOWN_CITIES.has(tail);
    if (code || city) {
      let rest = words.slice(0, -n);
      if (rest.at(-1) === "in" || rest.at(-1) === "at") rest = rest.slice(0, -1);
      if (!rest.length) break;
      return { artist: rest.join(" "), year, place: tail, ...(code ? { countryCode: code } : { city: tail }) };
    }
  }
  return { artist: words.join(" "), year };
}

/**
 * Shows for an artist, newest first, optionally narrowed by place and year.
 * If the whole query isn't an artist, the last word is tried as a city (one extra call).
 */
export async function searchShows(query: string): Promise<{ shows: SfmShow[]; interpreted: ShowQuery }> {
  const q = parseQuery(query);
  if (q.artist.length < 2) return { shows: [], interpreted: q };
  const run = async (x: ShowQuery) => {
    const params: Record<string, string> = { artistName: x.artist, p: "1" };
    if (x.year) params.year = x.year;
    if (x.countryCode) params.countryCode = x.countryCode;
    if (x.city) params.cityName = x.city;
    const page = await get<RawPage>("/search/setlists", params);
    return group(page?.setlist ?? []).slice(0, 20);
  };
  let shows = await run(q);
  let used = q;
  const words = q.artist.split(" ");
  if (!shows.length && !q.city && !q.countryCode && words.length > 1) {
    const guess: ShowQuery = { ...q, artist: words.slice(0, -1).join(" ").replace(/\s+(in|at)$/, ""), city: words.at(-1), place: words.at(-1) };
    const more = await run(guess);
    if (more.length) {
      shows = more;
      used = guess;
    }
  }
  return { shows, interpreted: used };
}

/** Everyone who played a venue on a date: the lineup for a festival or a bill. */
export async function lineup(venueId: string, sfmDate: string): Promise<SfmShow | null> {
  const page = await get<RawPage>("/search/setlists", { venueId, date: sfmDate, p: "1" });
  return group(page?.setlist ?? [])[0] ?? null;
}
