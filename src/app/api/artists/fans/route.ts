import { NextResponse } from "next/server";
import { DeezerError, deezerFans } from "@/lib/server/deezer";

/**
 * GET /api/artists/fans?name=… answers { fans: number | null } from Deezer.
 * One name per request so the CDN can cache each artist for everyone.
 */
const WINDOW_MS = 60_000;
const MAX_PER_WINDOW = 60;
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

export async function GET(req: Request) {
  const name = new URL(req.url).searchParams.get("name")?.trim().slice(0, 100);
  if (!name) return NextResponse.json({ fans: null, error: "name" }, { status: 400 });
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
  if (!allowed(ip)) return NextResponse.json({ fans: null, error: "busy" }, { status: 429, headers: { "Retry-After": "30" } });
  try {
    const fans = await deezerFans(name);
    return NextResponse.json({ fans }, { headers: { "Cache-Control": "public, s-maxage=604800, stale-while-revalidate=86400" } });
  } catch (e) {
    return NextResponse.json({ fans: null, error: e instanceof DeezerError ? e.message : "unavailable" }, { status: 502 });
  }
}
