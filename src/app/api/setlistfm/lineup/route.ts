import { NextResponse } from "next/server";
import { lineup, SetlistFmError } from "@/lib/server/setlistfm";

export async function GET(req: Request) {
  const sp = new URL(req.url).searchParams;
  const venueId = sp.get("venueId") ?? "";
  const date = sp.get("date") ?? "";
  if (!/^[\w-]+$/.test(venueId) || !/^\d{2}-\d{2}-\d{4}$/.test(date)) return NextResponse.json({ error: "Bad request" }, { status: 400 });
  try {
    return NextResponse.json({ show: await lineup(venueId, date) });
  } catch (e) {
    const status = e instanceof SetlistFmError ? e.status : 500;
    return NextResponse.json({ error: (e as Error).message }, { status });
  }
}
