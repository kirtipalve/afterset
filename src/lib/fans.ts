"use client";

/**
 * Deezer fan counts for a set of artist names, for the Wrapped lineup billing.
 * Cached in localStorage (and by the CDN per name), so each artist is looked up rarely:
 * known counts are kept for 90 days, unknown ones retried after 30.
 */
import { useEffect, useMemo, useState } from "react";

const KEY = "afterset:deezer-fans";
const KEEP_MS = 90 * 864e5, RETRY_MS = 30 * 864e5;
type Cache = Record<string, { f: number | null; t: number }>;

const read = (): Cache => {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? "{}") as Cache;
  } catch {
    return {};
  }
};
const fresh = (c: Cache[string] | undefined) => !!c && Date.now() - c.t < (c.f === null ? RETRY_MS : KEEP_MS);

/** Fan counts by lower-case name: a number, null when unknown, absent while still loading. */
export function useArtistFans(names: string[]): Map<string, number | null> {
  const wanted = useMemo(() => [...new Set(names.map((n) => n.trim().toLowerCase()).filter(Boolean))].sort(), [names.join("\u0000")]); // eslint-disable-line react-hooks/exhaustive-deps
  const [fans, setFans] = useState<Map<string, number | null>>(new Map());

  useEffect(() => {
    let live = true;
    const cache = read();
    const known = new Map<string, number | null>();
    for (const n of wanted) if (fresh(cache[n])) known.set(n, cache[n].f);
    setFans(new Map(known));
    const todo = wanted.filter((n) => !known.has(n));
    if (!todo.length) return;
    const original = new Map(names.map((n) => [n.trim().toLowerCase(), n.trim()]));
    (async () => {
      for (let i = 0; i < todo.length && live; i += 4) {
        const batch = todo.slice(i, i + 4);
        const got = await Promise.all(batch.map(async (n) => {
          try {
            const res = await fetch(`/api/artists/fans?name=${encodeURIComponent(original.get(n) ?? n)}`);
            if (!res.ok) return [n, undefined] as const; // a failed lookup is retried next time, not stored as unknown
            return [n, ((await res.json()) as { fans: number | null }).fans] as const;
          } catch {
            return [n, undefined] as const;
          }
        }));
        if (!live) return;
        const c = read();
        for (const [n, f] of got) {
          if (f === undefined) continue;
          c[n] = { f, t: Date.now() };
          known.set(n, f);
        }
        try {
          localStorage.setItem(KEY, JSON.stringify(c));
        } catch { /* storage full: still shown this time */ }
        setFans(new Map(known));
      }
    })();
    return () => {
      live = false;
    };
  }, [wanted]); // eslint-disable-line react-hooks/exhaustive-deps

  return fans;
}
