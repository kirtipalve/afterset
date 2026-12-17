"use client";

import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useMemo, useState } from "react";
import { Loading, Screen } from "@/components/Shell";
import { Btn, Cover, Icon, ShowRow, monoDate, toneFor } from "@/components/ui";
import { catalog } from "@/lib/providers/catalog";
import type { CatalogEvent } from "@/lib/providers/types";
import { getEntries } from "@/lib/selectors";
import { useStore } from "@/lib/store";
import { isNamedGenre, type Artist } from "@/lib/types";
import { cn, initials } from "@/lib/util";

const TABS = ["Shows", "Artists", "Venues", "Lists"] as const;
const RECENT = "afterset:recent-searches";
const norm = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

export default function Page() {
  return (
    <Suspense fallback={<Loading />}>
      <Search />
    </Suspense>
  );
}

function Search() {
  const { lib, ready } = useStore();
  const sp = useSearchParams();
  const router = useRouter();
  const path = usePathname();
  const [q, setQ] = useState(sp.get("q") ?? "");
  const tab = (TABS as readonly string[]).includes(sp.get("tab") ?? "") ? (sp.get("tab") as (typeof TABS)[number]) : "Shows";
  const [events, setEvents] = useState<CatalogEvent[]>([]);
  const [artists, setArtists] = useState<Artist[]>([]);
  const [recent, setRecent] = useState<string[]>([]);
  const term = q.trim();

  useEffect(() => {
    try {
      setRecent(JSON.parse(localStorage.getItem(RECENT) ?? "[]"));
    } catch {
      setRecent([]);
    }
  }, []);

  // Keep the query in the URL, and remember it once you stop typing
  useEffect(() => {
    const t = setTimeout(() => {
      const next = new URLSearchParams(sp.toString());
      if (term) next.set("q", term);
      else next.delete("q");
      router.replace(`${path}${next.size ? `?${next}` : ""}`, { scroll: false });
      if (term.length > 1) {
        setRecent((r) => {
          const list = [term, ...r.filter((x) => x.toLowerCase() !== term.toLowerCase())].slice(0, 6);
          localStorage.setItem(RECENT, JSON.stringify(list));
          return list;
        });
      }
    }, 700);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [term]);

  useEffect(() => {
    catalog.searchEvents(term, lib).then(setEvents);
    catalog.searchArtists(term, lib).then(setArtists);
  }, [term, lib]);

  const entries = getEntries(lib);
  const u = lib.user.username;
  const results = useMemo(() => {
    const n = norm(term);
    const mine = new Map(entries.map((e) => [e.event.id, e]));
    const venues = n.length > 1 ? lib.venues.filter((v) => norm(`${v.name} ${v.city} ${v.country}`).includes(n)) : [];
    const lists = n.length > 1 ? lib.lists.filter((l) => l.isPublic && norm(`${l.title} ${l.description ?? ""}`).includes(n)) : [];
    return { events: events.map((e) => ({ ev: e, entry: mine.get(e.event.id) })), venues, lists };
  }, [term, events, entries, lib]);
  const counts = { Shows: results.events.length, Artists: artists.length, Venues: results.venues.length, Lists: results.lists.length };
  const count = counts[tab];

  if (!ready) return <Loading />;
  return (
    <Screen>
      <div className="search-page">
        <label className="search-hero">
          <Icon name="search" size={22} />
          <input autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search Afterset" aria-label="Search Afterset" />
          {q && (
            <button type="button" onClick={() => setQ("")} aria-label="Clear search">
              <Icon name="close" />
            </button>
          )}
        </label>
        <nav className="profile-tabs" aria-label="Result type">
          {TABS.map((t) => (
            <Link key={t} href={`/search?${new URLSearchParams({ ...(term ? { q: term } : {}), tab: t })}`} replace scroll={false} className={cn(tab === t && "active")}>
              {t}
              {term.length > 1 && <b>{counts[t]}</b>}
            </Link>
          ))}
        </nav>

        {term.length < 2 ? (
          recent.length > 0 ? (
            <div className="recent-searches">
              <div className="ps-section-title">
                <h2>Recent searches</h2>
                <button
                  type="button"
                  onClick={() => {
                    localStorage.removeItem(RECENT);
                    setRecent([]);
                  }}
                >
                  Clear
                </button>
              </div>
              {recent.map((r) => (
                <button type="button" key={r} onClick={() => setQ(r)}>
                  <Icon name="search" size={15} />
                  {r}
                  <Icon name="chevron" size={14} />
                </button>
              ))}
            </div>
          ) : (
            <p className="result-count">SHOWS, ARTISTS, VENUES AND LISTS</p>
          )
        ) : count === 0 ? (
          <div className="ps-empty">
            <Icon name="search" size={26} />
            <h2>No {tab.toLowerCase()} for “{term}”</h2>
            <p>Try another artist, show, venue or list.</p>
            <Btn onClick={() => setQ("")}>Clear search</Btn>
          </div>
        ) : (
          <>
            <p className="result-count">
              {count} {count === 1 ? "RESULT" : "RESULTS"} FOR “{term.toUpperCase()}”
            </p>
            <div className="search-list">
              {tab === "Shows" &&
                results.events.map(({ ev, entry }) =>
                  entry ? (
                    <ShowRow key={ev.event.id} entry={entry} href={`/${u}/entry/${entry.attendance.id}`} meta={`In your diary · ${monoDate(ev.event.startDate)} · ${ev.venue?.name ?? ev.place.city}`} />
                  ) : (
                    <Link key={ev.event.id} href={`/show/${ev.event.id}`} className="ps-show-row no-day">
                      <Cover title={ev.event.name} date={ev.event.startDate} city={ev.place.city} size="xs" />
                      <div className="ps-row-copy">
                        <strong>{ev.event.name}</strong>
                        <span>
                          {monoDate(ev.event.startDate)} · {[ev.venue?.name, ev.place.city].filter(Boolean).join(", ")}
                        </span>
                      </div>
                    </Link>
                  ),
                )}
              {tab === "Artists" &&
                artists.map((a) => {
                  const n = entries.filter((e) => e.artists.some((x) => x.id === a.id)).length;
                  return (
                    <Link key={a.id} href={`/artist/${a.id}`} className="ps-show-row no-day">
                      <span className={cn("artist-thumb", `tone-${toneFor(a.name)}`)}>{initials(a.name)}</span>
                      <div className="ps-row-copy">
                        <strong>{a.name}</strong>
                        <span>{n ? `Seen ${n} ${n === 1 ? "time" : "times"}` : isNamedGenre(a.genre) ? a.genre : "Artist"}</span>
                      </div>
                    </Link>
                  );
                })}
              {tab === "Venues" &&
                results.venues.map((v) => (
                  <Link key={v.id} href={`/venue/${v.id}`} className="ps-show-row no-day">
                    <span className="venue-thumb">
                      <Icon name="pin" />
                    </span>
                    <div className="ps-row-copy">
                      <strong>{v.name}</strong>
                      <span>
                        Venue · {v.city}, {v.country}
                      </span>
                    </div>
                  </Link>
                ))}
              {tab === "Lists" &&
                results.lists.map((l) => (
                  <Link key={l.id} href={`/${u}/list/${l.slug}`} className="ps-show-row no-day">
                    <Cover title={l.title} size="xs" />
                    <div className="ps-row-copy">
                      <strong>{l.title}</strong>
                      <span>
                        List · {l.items.length} shows{l.ranked ? " · Ranked" : ""}
                      </span>
                    </div>
                  </Link>
                ))}
            </div>
          </>
        )}
      </div>
    </Screen>
  );
}
