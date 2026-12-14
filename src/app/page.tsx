"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo } from "react";
import { Ambient, Loading, Screen } from "@/components/Shell";
import { Btn, EntryCover, Logo, Stars, monoDate } from "@/components/ui";
import { buildSeedLibrary } from "@/lib/seed";
import { getEntries, getPlanned } from "@/lib/selectors";
import { computeStats } from "@/lib/stats";
import { useStore } from "@/lib/store";
import { MONTHS_LONG, daysUntil, parseDate, plural, todayISO } from "@/lib/util";

export default function Root() {
  const { ready, signedIn, lib } = useStore();
  const router = useRouter();
  const needsWelcome = ready && signedIn && !lib.user.onboarded;
  useEffect(() => {
    if (needsWelcome) router.replace("/welcome");
  }, [needsWelcome, router]);
  if (!ready || needsWelcome) return <Loading />;
  return signedIn ? <Home /> : <Landing />;
}

/* ---------------------------------------------------------------- landing */

/**
 * A row of typographic posters made from the sample diary. Decorative only: not a live
 * demo and not official artwork.
 */
function PosterWall() {
  const entries = useMemo(() => getEntries(buildSeedLibrary()).slice(0, 9), []);
  return (
    <div className="landing-wall" aria-hidden="true">
      {entries.map((e) => (
        <EntryCover key={e.attendance.id} entry={e} fluid />
      ))}
    </div>
  );
}

// Sound: DESIGN.md asks for an optional, muted-by-default ambient loop. There is no
// original or licensed track yet, so sound stays off and no toggle is shown.
// See design/afterset-v2/PROGRESS.md.
function Landing() {
  return (
    <div className="landing">
      <Ambient />
      <header className="landing-bar">
        <Logo />
        <Link href="/sign-in" className="landing-signin">
          Sign in
        </Link>
      </header>
      <main className="landing-hero rise">
        <span className="kicker" style={{ "--i": 0 } as React.CSSProperties}>
          Your life in live music
        </span>
        <h1 style={{ "--i": 1 } as React.CSSProperties}>
          The music ends.
          <br />
          The memories don’t.
        </h1>
        <p style={{ "--i": 2 } as React.CSSProperties}>Document the nights. Discover your taste. Relive your eras.</p>
        <div style={{ "--i": 3 } as React.CSSProperties}>
          <Btn primary href="/sign-in">
            Get started
          </Btn>
        </div>
      </main>
      <PosterWall />
    </div>
  );
}

/* ------------------------------------------------------------------- home */

function greeting() {
  const h = new Date().getHours();
  return h < 5 ? "Late night" : h < 12 ? "Good morning" : h < 18 ? "Good afternoon" : "Good evening";
}

const MONTH_DAY = (iso: string) => MONTHS_LONG[parseDate(iso).getMonth()];

function Home() {
  const { lib, updateAttendance, toast } = useStore();
  const u = lib.user.username;
  const entries = getEntries(lib);
  const planned = getPlanned(lib);
  const today = todayISO();
  const year = Number(today.slice(0, 4));
  const lifetime = useMemo(() => computeStats(lib), [lib]);
  const thisYear = useMemo(() => computeStats(lib, year), [lib, year]);
  const going = planned.filter((e) => (e.event.endDate ?? e.event.startDate) >= today);
  const missed = planned.filter((e) => (e.event.endDate ?? e.event.startDate) < today);

  const md = today.slice(5);
  const onThisDay = entries.filter((e) => e.event.startDate.slice(5) === md && e.event.startDate < today);
  const thisMonth = onThisDay.length ? [] : entries.filter((e) => e.event.startDate.slice(5, 7) === md.slice(0, 2) && e.event.startDate.slice(0, 4) !== today.slice(0, 4));
  const memory = onThisDay[0] ?? thisMonth[0];
  const d = new Date();
  const dateLabel = d.toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "short" });
  const first = lib.user.displayName.split(" ")[0];
  const empty = entries.length === 0 && going.length === 0;
  let i = 0;
  const rise = () => ({ "--i": i++ }) as React.CSSProperties;

  return (
    <Screen ambient className="home rise">
      <header className="home-head" style={rise()}>
        <div className="home-topline">
          <span className="kicker">{dateLabel}</span>
          <Btn primary icon="plus" href="/add">Log a show</Btn>
        </div>
        <div className="home-greeting">
          <h1>
            {greeting()}, {first}.
          </h1>
          <p>{empty ? "Your diary starts with one night." : "Every night has a story."}</p>
        </div>
      </header>

      {entries.length > 0 && (
        <dl className="home-totals" style={rise()}>
          {(
            [
              [lifetime.totalEvents, lifetime.totalEvents === 1 ? "Show" : "Shows"],
              [lifetime.uniqueArtists, lifetime.uniqueArtists === 1 ? "Artist" : "Artists"],
              [lifetime.cities.length, lifetime.cities.length === 1 ? "City" : "Cities"],
            ] as const
          ).map(([n, label]) => (
            <div key={label}>
              <dt>{label}</dt>
              <dd>{n}</dd>
            </div>
          ))}
        </dl>
      )}

      {missed.length > 0 && (
        <section className="home-section" style={rise()}>
          {missed.map((e) => (
            <article key={e.attendance.id} className="home-confirm">
              <EntryCover entry={e} size="xs" />
              <div>
                <strong>Did you go to {e.event.name}?</strong>
                <p>
                  {monoDate(e.event.startDate)} · {e.venue.name}
                </p>
              </div>
              <Link
                href={`/${u}/entry/${e.attendance.id}?edit=1`}
                onClick={() => {
                  updateAttendance(e.attendance.id, { status: "attended" });
                  toast("Moved to your diary", "ok", "Add a rating and a few words.");
                }}
              >
                Yes, add it →
              </Link>
            </article>
          ))}
        </section>
      )}

      {empty && (
        <section className="home-section home-empty" style={rise()}>
          <h2>Start with the night you remember best.</h2>
          <p>It doesn’t need to be recent. Search for the show, or add it by hand.</p>
          <Link href="/settings?tab=Import">Or import your history →</Link>
        </section>
      )}

      {going.length > 0 && (
        <section className="home-section" style={rise()}>
          <div className="home-section-head">
            <h2>Coming up</h2>
            <span className="home-plan-count">{going.length} planned</span>
          </div>
          <div className="home-upcoming">
            {going.map((e) => {
              const n = daysUntil(e.event.startDate);
              return (
                <Link href={`/${u}/entry/${e.attendance.id}`} className="home-event" key={e.attendance.id}>
                  <EntryCover entry={e} fluid />
                  <div>
                    <h3>{e.event.name}</h3>
                    <p>{parseDate(e.event.startDate).toLocaleDateString("en-GB", { day: "numeric", month: "short" })} · {e.venue.city}</p>
                    <small className="home-countdown">{n < 0 ? "Ongoing" : n === 0 ? "Tonight" : n === 1 ? "Tomorrow" : `In ${n} days`}</small>
                  </div>
                </Link>
              );
            })}
          </div>
        </section>
      )}

      {entries.length > 0 && (
        <section className="home-section" style={rise()}>
          <div className="home-section-head">
            <h2>Recent nights</h2>
            <Link href={`/${u}/diary`}>Open diary →</Link>
          </div>
          <div className="poster-grid">
            {entries.slice(0, 4).map((e) => (
              <Link key={e.attendance.id} href={`/${u}/entry/${e.attendance.id}`} className="poster-card">
                <EntryCover entry={e} fluid />
                <h3>{e.event.name}</h3>
                <p>
                  {MONTH_DAY(e.event.startDate)} {parseDate(e.event.startDate).getFullYear()} · {e.venue.city}
                </p>
                {e.review?.rating ? <Stars value={e.review.rating} compact /> : null}
              </Link>
            ))}
          </div>
        </section>
      )}

      {(memory || thisYear.totalEvents > 0) && (
        <section className="home-section home-pair" style={rise()}>
          {memory && (
            <div className="home-memory">
              <div className="home-section-head">
                <h2>{onThisDay.length ? "On this day" : `${MONTHS_LONG[d.getMonth()]}, years ago`}</h2>
              </div>
              <Link href={`/${u}/entry/${memory.attendance.id}`} className="home-event">
                <EntryCover entry={memory} size="sm" />
                <div>
                  <small>{plural(year - parseDate(memory.event.startDate).getFullYear(), "year", "years")} ago</small>
                  <h3>{memory.event.name}</h3>
                  <p>
                    {memory.venue.name} · {memory.venue.city}
                  </p>
                </div>
              </Link>
            </div>
          )}
          {thisYear.totalEvents > 0 && (
            <div className="home-year">
              <div className="home-section-head">
                <h2>Your {year}</h2>
              </div>
              <p className="home-year-line">
                {plural(thisYear.totalEvents, "night", "nights")}, {plural(thisYear.uniqueArtists, "artist", "artists")} and{" "}
                {plural(thisYear.cities.length, "city", "cities")} so far.
              </p>
              <Link href={`/${u}/stats/${year}`}>See your year →</Link>
            </div>
          )}
        </section>
      )}
    </Screen>
  );
}
