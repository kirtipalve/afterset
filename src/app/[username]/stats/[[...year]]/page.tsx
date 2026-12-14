"use client";

import Link from "next/link";
import { useParams, useSearchParams } from "next/navigation";
import { Suspense, useMemo, useState } from "react";
import { SubNav } from "@/components/figma/SubNav";
import { ProfilePage } from "@/components/Profile";
import { NotFoundBlock } from "@/components/Shell";
import { Avatar, Bars, Btn, Empty, EntryCover, SectionTitle, StatStrip } from "@/components/ui";
import { renderCard, shareOrDownload } from "@/lib/shareCard";
import { useStore } from "@/lib/store";
import { getEntries } from "@/lib/selectors";
import { computeStats, fmtRating, type Stats as StatsData } from "@/lib/stats";
import type { Library } from "@/lib/types";
import { MONTHS_LONG, cn, monthShort, plural } from "@/lib/util";

export default function StatsPage() {
  const params = useParams<{ year?: string[] }>();
  const raw = params.year?.[0];
  return (
    <ProfilePage tab="Stats">
      {({ lib, u }) => {
        const scope = raw ? Number(raw) : "all";
        if (raw && (!/^\d{4}$/.test(raw) || params.year!.length > 1)) return <NotFoundBlock />;
        return (
          <Suspense>
            <Stats lib={lib} u={u} scope={scope} />
          </Suspense>
        );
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

const SECTIONS = [
  { key: "dna", label: "Music DNA" },
  { key: "numbers", label: "By the Numbers" },
  { key: "wrapped", label: "Wrapped" },
] as const;
type Section = (typeof SECTIONS)[number]["key"];

/** Stats has three sections: Music DNA, By the Numbers and Wrapped (?section=…). */
function Stats({ lib, u, scope }: { lib: Library; u: string; scope: "all" | number }) {
  const sp = useSearchParams();
  const section: Section = SECTIONS.some((x) => x.key === sp.get("section")) ? (sp.get("section") as Section) : "dna";
  const years = useMemo(() => [...new Set(getEntries(lib).map((e) => Number(e.event.startDate.slice(0, 4))))].sort((a, b) => b - a), [lib]);
  // Wrapped is always one year: the chosen one, or the latest with shows.
  const wrappedYear = scope === "all" ? years[0] : scope;
  const s = useMemo(() => computeStats(lib, section === "wrapped" && wrappedYear ? wrappedYear : scope), [lib, scope, section, wrappedYear]);
  const all = useMemo(() => computeStats(lib, "all"), [lib]);
  const q = (sec: Section) => (sec === "dna" ? "" : `?section=${sec}`);
  const shownScope = section === "wrapped" ? wrappedYear : scope;

  return (
    <>
      <div className="ps-page-head">
        <div>
          <h1>Stats</h1>
          <p>{shownScope === "all" ? "All time" : shownScope ? `${shownScope}` : "All time"}</p>
        </div>
        {years.length > 0 && (
          <nav className="year-toggle" aria-label="Period">
            {section !== "wrapped" && (
              <Link href={`/${u}/stats${q(section)}`} className={cn(scope === "all" && "active")}>
                All time
              </Link>
            )}
            {years.map((y) => (
              <Link key={y} href={`/${u}/stats/${y}${q(section)}`} className={cn(shownScope === y && "active")}>
                {y}
              </Link>
            ))}
          </nav>
        )}
      </div>
      <SubNav label="Stats sections" active={SECTIONS.find((x) => x.key === section)!.label} items={SECTIONS.map((x) => ({ label: x.label, href: `/${u}/stats${scope === "all" ? "" : `/${scope}`}${q(x.key)}` }))} />

      {s.totalEvents === 0 ? (
        <Empty icon="chart" title={shownScope === "all" || !shownScope ? "No stats yet" : `No shows in ${shownScope}`} body="Stats fill in as you add shows." />
      ) : section === "dna" ? (
        <MusicDna s={s} all={all} scope={scope} />
      ) : section === "numbers" ? (
        <Numbers s={s} all={all} u={u} scope={scope} />
      ) : (
        <Wrapped s={s} u={u} year={wrappedYear!} lib={lib} />
      )}
    </>
  );
}

/** Taste: your listening archetype, genres, the artists you return to, and how it changed. */
function MusicDna({ s, all, scope }: { s: StatsData; all: StatsData; scope: "all" | number }) {
  const p = s.personality;
  const evolution = [...all.years].filter((y) => y.topGenre).sort((a, b) => a.year - b.year);
  return (
    <div className="stats-stack">
      <section className="dna-card" style={{ "--dna-a": p.colors[0], "--dna-b": p.colors[1] } as React.CSSProperties}>
        <span>YOUR MUSIC DNA{scope === "all" ? "" : ` · ${scope}`}</span>
        <h2>{p.name}</h2>
        <p className="dna-tagline">{p.tagline}</p>
        <p>{p.description}</p>
      </section>
      <section>
        <SectionTitle title="Traits" />
        <Bars rows={p.traits.map((t) => ({ label: `${t.label} · ${Math.round(t.value * 100)}%`, value: Math.round(t.value * 100) }))} />
      </section>
      <section>
        <SectionTitle title="Genres" />
        <Bars rows={s.genres.slice(0, 6).map((g) => ({ label: `${g.genre} · ${Math.round(g.share * 100)}%`, value: g.count }))} accentIndex={0} />
      </section>
      <section>
        <SectionTitle title="Most seen" />
        <Bars rows={s.topArtists.slice(0, 8).map((a) => ({ label: a.item.name, value: a.count, href: `/artist/${a.item.id}` }))} accentIndex={0} />
      </section>
      {scope === "all" && evolution.length > 1 && (
        <section>
          <SectionTitle title="How your taste changed" />
          <div className="city-totals">
            {evolution.map((y) => (
              <span key={y.year}>
                {y.year} <b>{y.topGenre}</b>
              </span>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}

/** Counts and charts, as before. */
function Numbers({ s, all, u, scope }: { s: StatsData; all: StatsData; u: string; scope: "all" | number }) {
  const busiest = s.monthCounts.indexOf(Math.max(...s.monthCounts));
  const maxMonth = Math.max(1, ...s.monthCounts);
  return (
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
            <Bars rows={[...all.years].sort((a, b) => a.year - b.year).map((y) => ({ label: String(y.year), value: y.events, href: `/${u}/stats/${y.year}?section=numbers` }))} />
          </section>
        )}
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
  );
}

/** One year, summed up, with a shareable card. */
function Wrapped({ s, u, year, lib }: { s: StatsData; u: string; year: number; lib: Library }) {
  const { toast } = useStore();
  const [busy, setBusy] = useState(false);
  const top = s.mostSeenArtist;
  const genre = s.genres[0];
  const fav = s.favouriteEntry;
  const lines = [
    top && `Most seen: ${top.item.name} (${plural(top.count, "time")})`,
    s.favouriteVenue && `Favourite venue: ${s.favouriteVenue.item.name}`,
    genre && `Sound of the year: ${genre.genre}`,
    s.busiestMonth && `Busiest month: ${MONTHS_LONG[s.busiestMonth.month]}`,
  ].filter((x): x is string => !!x);
  const share = async () => {
    setBusy(true);
    try {
      const blob = await renderCard({
        bg: s.personality.colors,
        fg: "#f0f5f4",
        accent: "#b8eeef",
        kicker: `${year} WRAPPED`,
        big: plural(s.totalEvents, "show"),
        lines: [`${plural(s.uniqueArtists, "artist")} · ${plural(s.cities.length, "city", "cities")}`, s.personality.name],
        list: lines.map((l) => ({ label: l })),
        footer: `afterset · @${lib.user.username}`,
      });
      const how = await shareOrDownload(blob, `afterset-wrapped-${year}.png`);
      toast(how === "shared" ? "Shared" : "Card downloaded");
    } catch {
      toast("Couldn’t make the card", "error");
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="stats-stack">
      <section className="dna-card wrapped" style={{ "--dna-a": s.personality.colors[0], "--dna-b": s.personality.colors[1] } as React.CSSProperties}>
        <span>{year} WRAPPED</span>
        <h2>{plural(s.totalEvents, "show")}</h2>
        <p className="dna-tagline">
          {plural(s.uniqueArtists, "artist")}, {plural(s.festivals, "festival")} and {plural(s.cities.length, "city", "cities")}. You were {s.personality.name}.
        </p>
        <ul>
          {lines.map((l) => (
            <li key={l}>{l}</li>
          ))}
          {s.firstTimers.length > 0 && <li>{plural(s.firstTimers.length, "artist")} seen for the first time</li>}
          {s.fiveStarNights > 0 && <li>{plural(s.fiveStarNights, "five-star night")}</li>}
          <li>About {s.est.hoursOfMusic} hours of live music (est.)</li>
        </ul>
        <Btn icon="share" onClick={share} disabled={busy}>
          {busy ? "Making your card…" : "Share your Wrapped"}
        </Btn>
      </section>
      {fav && (
        <section>
          <SectionTitle title="Night of the year" />
          <Link href={`/${u}/entry/${fav.attendance.id}`} className="review-card">
            <EntryCover entry={fav} size="xs" />
            <div>
              <strong>{fav.event.name}</strong>
              <p>
                {fav.venue.name} · {fav.venue.city}
              </p>
            </div>
          </Link>
        </section>
      )}
    </div>
  );
}
