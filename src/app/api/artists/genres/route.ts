import { NextResponse } from "next/server";
import type { GenreResult } from "@/lib/genres";
import { GenreLookupError, lookupGenre } from "@/lib/server/genres";

/**
 * Genres for artists already in a diary: POST { artists: [{ id, name, spotifyId?, musicbrainzId? }] }
 * (up to 6) answers { results: { [id]: { genre, tags, source, musicbrainzId? } } }.
 * The app stores each result on the artist, so a lookup happens once per artist.
 * On a service failure the answer carries what was found so far, plus error and retryAfter.
 */

export const maxDuration = 60;

const MAX_ARTISTS = 6;
const WINDOW_MS = 60_000;
const MAX_PER_WINDOW = 8; // batches per visitor per minute (each takes ~7–14 s anyway)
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

const str = (v: unknown, max = 100) => (typeof v === "string" && v.trim() ? v.trim().slice(0, max) : undefined);

export async function POST(req: Request) {
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
  if (!allowed(ip)) return NextResponse.json({ results: {}, error: "busy", retryAfter: 20 });
  const body = (await req.json().catch(() => null)) as { artists?: Record<string, unknown>[] } | null;
  const wanted = (body?.artists ?? [])
    .map((a) => ({ id: str(a?.id), name: str(a?.name), spotifyId: str(a?.spotifyId, 40), musicbrainzId: str(a?.musicbrainzId, 40) }))
    .filter((a): a is { id: string; name: string; spotifyId: string | undefined; musicbrainzId: string | undefined } => !!a.id && !!a.name)
    .slice(0, MAX_ARTISTS);

  const results: Record<string, GenreResult> = {};
  try {
    for (const a of wanted) results[a.id] = await lookupGenre(a);
    return NextResponse.json({ results });
  } catch (e) {
    const err = e instanceof GenreLookupError ? e : null;
    return NextResponse.json({ results, error: err?.message ?? "unavailable", retryAfter: err?.retryAfter ?? 60 });
  }
}
