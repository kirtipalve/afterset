"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useMemo } from "react";
import { ProfilePage } from "@/components/Profile";
import { NotFoundBlock } from "@/components/Shell";
import { Avatar, Bars, Empty, SectionTitle, StatStrip } from "@/components/ui";
import { getEntries } from "@/lib/selectors";
import { computeStats, fmtRating } from "@/lib/stats";
import type { Library } from "@/lib/types";
import { cn, monthShort } from "@/lib/util";

export default function StatsPage() {
  const params = useParams<{ year?: string[] }>();
  const raw = params.year?.[0];
  return (
    <ProfilePage tab="Stats">
      {({ lib, u }) => {
        const scope = raw ? Number(raw) : "all";
        if (raw && (!/^\d{4}$/.test(raw) || params.year!.length > 1)) return <NotFoundBlock />;
        return <Stats lib={lib} u={u} scope={scope} />;
      }}
    </ProfilePage>
  );
}

/** Equirectangular dots for each city, sized by visits. */
function CityDots({ cities }: { cities: { city: string; count: number; lat: number; lng: number }[] }) {
  const max = Math.max(1, ...cities.map((c) => c.count));
  // Fit the view to the cities themselves, with some padding, so nearby cities don't pile up
  const lngs = cities.map((c) => c.lng);
  const lats = cities.map((c) => c.lat);
  const pad = 12;
  const x0 = Math.min(...lngs) - pad, x1 = Math.max(...lngs) + pad;
  const y0 = Math.min(...lats) - pad, y1 = Math.max(...lats) + pad;
  return (
    <div className="map-panel world dots" role="img" aria-label={`Map of ${cities.length} cities`}>
      {cities.map((c) => {
        const r = 6 + (c.count / max) * 10;
        return (
          <span
            key={c.city}
            className="city-dot"
            title={`${c.city}: ${c.count}`}
            style={{ left: `${((c.lng - x0) / (x1 - x0)) * 100}%`, top: `${((y1 - c.lat) / (y1 - y0)) * 100}%`, width: r, height: r }}
          />
        );
      })}
    </div>
  );
}

function Stats({ lib, u, scope }: { lib: Library; u: string; scope: "all" | number }) {
  const s = useMemo(() => computeStats(lib, scope), [lib, scope]);
  const years = useMemo(() => [...new Set(getEntries(lib).map((e) => Number(e.event.startDate.slice(0, 4))))].sort((a, b) => b - a), [lib]);
  const all = useMemo(() => computeStats(lib, "all"), [lib]);
  const busiest = s.monthCounts.indexOf(Math.max(...s.monthCounts));
  const maxMonth = Math.max(1, ...s.monthCounts);

  return (
    <>
      <div className="ps-page-head">
        <div>
          <h1>Stats</h1>
          <p>{scope === "all" ? "All time" : `${scope}`}</p>
        </div>
        {years.length > 0 && (
          <nav className="year-toggle" aria-label="Period">
            <Link href={`/${u}/stats`} className={cn(scope === "all" && "active")}>
              All time
            </Link>
            {years.map((y) => (
              <Link key={y} href={`/${u}/stats/${y}`} className={cn(scope === y && "active")}>
                {y}
              </Link>
            ))}
          </nav>
        )}
      </div>

      {s.totalEvents === 0 ? (
        <Empty icon="chart" title={scope === "all" ? "No stats yet" : `No shows in ${scope}`} body="Stats fill in as you add shows." />
      ) : (
        <>
          <StatStrip
            values={[
              [s.totalEvents, "SHOWS"],
              [s.uniqueArtists, "ARTISTS"],
              [s.festivals, "FESTIVALS"],
              [s.cities.length, "CITIES"],
              [s.countries.length, "COUNTRIES"],
            ]}
          />
          <div className="stats-stack">
            <section>
              <SectionTitle title="Most seen" />
              <Bars rows={s.topArtists.slice(0, 8).map((a) => ({ label: a.item.name, value: a.count, href: `/artist/${a.item.id}` }))} accentIndex={0} />
            </section>
            <section>
              <SectionTitle title="Most visited venues" />
              <Bars rows={s.topVenues.slice(0, 6).map((v) => ({ label: v.item.name, value: v.count, href: `/venue/${v.item.id}` }))} accentIndex={0} />
            </section>
            <section>
              <SectionTitle title="Shows per month" />
              <div className="vertical-bars" role="img" aria-label={`Busiest month: ${monthShort(busiest)}, ${s.monthCounts[busiest]} shows`}>
                {s.monthCounts.map((n, i) => (
                  <div key={i} title={`${monthShort(i)}: ${n}`}>
                    <small>{n || ""}</small>
                    <i className={i === busiest ? "accent" : ""} style={{ height: `${(n / maxMonth) * 100}%` }} />
                    <span>{monthShort(i)[0]}</span>
                  </div>
                ))}
              </div>
            </section>
            {scope === "all" && (
              <section>
                <SectionTitle title="Shows per year" />
                <Bars rows={[...all.years].sort((a, b) => a.year - b.year).map((y) => ({ label: String(y.year), value: y.events, href: `/${u}/stats/${y.year}` }))} />
              </section>
            )}
            <section>
              <SectionTitle title="Genres" />
              <Bars rows={s.genres.slice(0, 6).map((g) => ({ label: `${g.genre} · ${Math.round(g.share * 100)}%`, value: g.count }))} />
            </section>
            <section>
              <SectionTitle title="Cities" />
              <CityDots cities={s.cities} />
              <div className="city-totals">
                {s.cities.slice(0, 8).map((c) => (
                  <span key={c.city}>
                    {c.city} <b>{c.count}</b>
                  </span>
                ))}
              </div>
            </section>
            {s.companions.length > 0 && (
              <section>
                <SectionTitle title="Went with most" />
                <div className="people-stats">
                  {s.companions.slice(0, 4).map((c) => (
                    <div key={c.item.id}>
                      <Avatar name={c.item.name} />
                      <strong>{c.item.name.split(" ")[0]}</strong>
                      <span>{c.count} shows</span>
                    </div>
                  ))}
                </div>
                {s.soloNights > 0 && <p className="hint-line">{s.soloNights} on your own.</p>}
              </section>
            )}
            <section>
              <SectionTitle title="Ratings" />
              <StatStrip
                values={[
                  [fmtRating(s.avgRating), "AVG RATING"],
                  [s.fiveStarNights, "FIVE-STAR NIGHTS"],
                ]}
              />
            </section>
            <section>
              <SectionTitle title="Time at shows" />
              <div className="estimate">
                <strong>{s.est.hoursOfMusic}</strong>
                <span>
                  HOURS OF LIVE MUSIC <i>EST.</i>
                </span>
              </div>
              <p className="hint-line">Estimated from show type: about 2 hours for a concert, 4 for a DJ set, 9 a day at a festival.</p>
            </section>
          </div>
        </>
      )}
    </>
  );
}
