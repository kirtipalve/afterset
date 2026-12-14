import { NextResponse } from "next/server";
import { searchArtists, SpotifyError, spotifyConfigured } from "@/lib/server/spotify";

/**
 * Artist autocomplete for Log a show. Proxies Spotify so the client secret stays on the server.
 * Always answers 200 with a JSON body; the form falls back to the person's own artists and
 * manual entry whenever `artists` is empty or `error` is set.
 */

// A light per-visitor limit so the endpoint can't be used to burn through the app's Spotify quota.
const WINDOW_MS = 60_000;
const MAX_PER_WINDOW = 40;
const hits = new Map<string, { start: number; n: number }>();

function allowed(ip: string) {
  const now = Date.now();
  const h = hits.get(ip);
  if (!h || now - h.start > WINDOW_MS) {
    if (hits.size > 5000) hits.clear();
    hits.set(ip, { start: now, n: 1 });
    return true;
  }
  h.n++;
  return h.n <= MAX_PER_WINDOW;
}

export async function GET(req: Request) {
  const q = (new URL(req.url).searchParams.get("q") ?? "").slice(0, 100);
  if (!spotifyConfigured()) return NextResponse.json({ artists: [], configured: false });
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
  if (!allowed(ip)) return NextResponse.json({ artists: [], configured: true, error: "Too many searches. Type the name instead, or try again in a minute.", retryAfter: 60 });
  try {
    return NextResponse.json({ artists: await searchArtists(q), configured: true }, { headers: { "Cache-Control": "private, max-age=60" } });
  } catch (e) {
    const err = e instanceof SpotifyError ? e : null;
    // Network errors and timeouts land here too. Never pass raw upstream details to the browser.
    return NextResponse.json({ artists: [], configured: true, error: err?.message ?? "Spotify search is unavailable right now.", retryAfter: err?.retryAfter });
  }
}
