import { sameArtistName } from "@/lib/genres";

/**
 * How big an artist is, as Deezer's public fan count (no key needed). Spotify no longer gives
 * apps like this one popularity or follower numbers, and nobody publishes stream counts.
 *
 * Matching is by name only, so it is strict: one exact-name match is used; with several, the
 * biggest is used only when it dwarfs the rest (Deezer often has tiny duplicate pages for the
 * same act). Anything else is unknown (null), never a guess.
 */
export class DeezerError extends Error {}

const SEARCH = "https://api.deezer.com/search/artist";
const DWARFS = 20;

export async function deezerFans(name: string, doFetch: typeof fetch = fetch): Promise<number | null> {
  const res = await doFetch(`${SEARCH}?${new URLSearchParams({ q: name, limit: "15" })}`, { headers: { Accept: "application/json" }, signal: AbortSignal.timeout(8000) });
  if (!res.ok) throw new DeezerError(`Deezer ${res.status}`);
  const body = (await res.json()) as { data?: { name: string; nb_fan?: number }[]; error?: { message?: string } };
  if (body.error) throw new DeezerError(body.error.message ?? "Deezer error");
  const same = (body.data ?? []).filter((a) => typeof a.nb_fan === "number" && sameArtistName(a.name, name)).map((a) => a.nb_fan!).sort((a, b) => b - a);
  if (!same.length) return null;
  if (same.length === 1 || same[0] >= same[1] * DWARFS) return same[0];
  return null;
}
