import { NextResponse } from "next/server";
import { searchShows, SetlistFmError, setlistFmConfigured } from "@/lib/server/setlistfm";

export async function GET(req: Request) {
  const q = new URL(req.url).searchParams.get("q") ?? "";
  if (!setlistFmConfigured()) return NextResponse.json({ shows: [], configured: false });
  try {
    return NextResponse.json({ ...(await searchShows(q)), configured: true });
  } catch (e) {
    const status = e instanceof SetlistFmError ? e.status : 500;
    return NextResponse.json({ shows: [], configured: true, error: (e as Error).message }, { status });
  }
}
