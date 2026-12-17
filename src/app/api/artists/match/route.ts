import { NextResponse } from "next/server";
import { matchArtist, SpotifyError, spotifyConfigured } from "@/lib/server/spotify";

/**
 * Spotify photos for artists already in a diary: POST { artists: [{ name, spotifyId? }] }
 * (up to 20) answers { matches: { [name]: { spotifyId, imageUrl } | null } }.
 * A null means Spotify has no exact match; the app keeps its own artwork for that artist.
 */

const MAX_NAMES = 20;
const WINDOW_MS = 60_000;
const MAX_PER_WINDOW = 6; // batches per visitor per minute
const hits = new Map<string, { start: number; n: number }>();

function allowed(ip: string) {
  const now = Date.now();
  const h = hits.get(ip);
  if (!h || now - h.start > WINDOW_MS) {
    if (hits.size > 5000) hits.clear();
    hits.set(ip, { start: now, n: 1 });
    return true;
  }
  return ++h.n <= MAX_PER_WINDOW;
}

export async function POST(req: Request) {
  if (!spotifyConfigured()) return NextResponse.json({ matches: {}, configured: false });
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
  if (!allowed(ip)) return NextResponse.json({ matches: {}, configured: true, error: "busy", retryAfter: 60 });
  const body = (await req.json().catch(() => null)) as { artists?: { name?: unknown; spotifyId?: unknown }[] } | null;
  const wanted = (body?.artists ?? [])
    .filter((a) => typeof a?.name === "string" && a.name.trim().length >= 1)
    .slice(0, MAX_NAMES)
    .map((a) => ({ name: (a.name as string).trim().slice(0, 100), spotifyId: typeof a.spotifyId === "string" ? a.spotifyId : undefined }));

  const matches: Record<string, { spotifyId: string; imageUrl: string } | null> = {};
  try {
    // One at a time: a diary's backlog is small, and it keeps well inside Spotify's limits.
    for (const a of wanted) {
      const m = await matchArtist(a.name, a.spotifyId);
      const image = m?.largeImageUrl ?? m?.imageUrl;
      matches[a.name] = m && image ? { spotifyId: m.spotifyId, imageUrl: image } : null;
    }
    return NextResponse.json({ matches, configured: true });
  } catch (e) {
    const err = e instanceof SpotifyError ? e : null;
    // Return what was found before the failure; the rest is tried again later.
    return NextResponse.json({ matches, configured: true, error: err?.message ?? "unavailable", retryAfter: err?.retryAfter ?? 60 });
  }
}
