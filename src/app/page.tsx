"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo } from "react";
import { Loading, Screen } from "@/components/Shell";
import { Btn, Empty, EntryCover, Logo, PageHead, SectionTitle, StatStrip, Stars, monoDate } from "@/components/ui";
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

/** A static wall of sample covers. Not a live demo account: nothing here is clickable. */
function CoverWall() {
  const entries = useMemo(() => getEntries(buildSeedLibrary()).slice(0, 18), []);
  return (
    <section className="cover-wall" aria-hidden="true">
      <div className="cover-grid">
        {entries.map((e) => (
          <EntryCover key={e.attendance.id} entry={e} size="lg" fluid />
        ))}
      </div>
    </section>
  );
}

function Landing() {
  return (
    <div className="landing-page">
      <header className="public-header page-width">
        <Logo />
        <nav>
          <Btn primary href="/sign-in">
            Sign in
          </Btn>
        </nav>
      </header>
      <main>
        <section className="hero page-width">
          <span className="eyebrow">YOUR LIVE MUSIC DIARY</span>
          <h1>
            Every show you’ve
            <br />
            ever been to.
          </h1>
          <p>Afterset is a diary for live music. Log the nights, keep the details, see the whole story.</p>
          <div>
            <Btn primary href="/sign-in">
              Continue with Google
            </Btn>
          </div>
        </section>
        <CoverWall />
        <section className="feature-columns page-width">
          <article>
            <span>01</span>
            <h2>Diary</h2>
            <p>Every show, in order, with ratings and notes.</p>
          </article>
          <article>
            <span>02</span>
            <h2>Lists</h2>
            <p>Rank your best sets, venues and festivals.</p>
          </article>
          <article>
            <span>03</span>
            <h2>Stats</h2>
            <p>Artists, venues and cities, counted for you.</p>
          </article>
        </section>
      </main>
      <footer className="site-footer page-width">
        <Logo />
        <span>Made for the nights worth remembering.</span>
        <nav>
          <a href="https://www.setlist.fm" target="_blank" rel="noreferrer">
            Show data from setlist.fm
          </a>
        </nav>
      </footer>
    </div>
  );
}

/* ------------------------------------------------------------------- home */

function greeting() {
  const h = new Date().getHours();
  return h < 5 ? "Late night" : h < 12 ? "Morning" : h < 18 ? "Afternoon" : "Evening";
}

function Home() {
  const { lib, updateAttendance, toast } = useStore();
  const u = lib.user.username;
  const entries = getEntries(lib);
  const planned = getPlanned(lib);
  const today = todayISO();
  const year = Number(today.slice(0, 4));
  const stats = useMemo(() => computeStats(lib, year), [lib, year]);
  const going = planned.filter((e) => e.event.startDate >= today);
  const missed = planned.filter((e) => (e.event.endDate ?? e.event.startDate) < today);

  const md = today.slice(5);
  const onThisDay = entries.filter((e) => e.event.startDate.slice(5) === md && e.event.startDate < today);
  const thisMonth = onThisDay.length ? [] : entries.filter((e) => e.event.startDate.slice(5, 7) === md.slice(0, 2) && e.event.startDate.slice(0, 4) !== today.slice(0, 4));
  const memory = onThisDay[0] ?? thisMonth[0];
  const d = new Date();
  const dateLabel = d.toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long" }).toUpperCase();
  const first = lib.user.displayName.split(" ")[0];

  return (
    <Screen>
      <PageHead
        eyebrow={dateLabel}
        title={`${greeting()}, ${first}.`}
        action={
          <Btn primary icon="plus" href="/add" label="Add a show">
            Add a show
          </Btn>
        }
      />

      {missed.length > 0 && (
        <section className="ps-section">
          {missed.map((e) => (
            <article key={e.attendance.id} className="your-entry prompt">
              <span>?</span>
              <div>
                <strong>Went to {e.event.name}?</strong>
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
                Add your entry →
              </Link>
            </article>
          ))}
        </section>
      )}

      {entries.length === 0 && going.length === 0 ? (
        <Empty icon="music" title="Your diary starts with one show" body="Add the first night you remember. It doesn’t need to be recent.">
          <Btn primary icon="plus" href="/add">
            Add a show
          </Btn>
          <Btn href="/settings?tab=Import">Import history</Btn>
        </Empty>
      ) : (
        <>
          {going.length > 0 && (
            <section className="ps-section">
              <SectionTitle title="Going" />
              <div className="going-grid">
                {going.slice(0, 4).map((e) => {
                  const n = daysUntil(e.event.startDate);
                  return (
                    <Link href={`/${u}/entry/${e.attendance.id}`} className="going-card" key={e.attendance.id}>
                      <EntryCover entry={e} size="sm" />
                      <div>
                        <span>{n === 0 ? "TONIGHT" : n === 1 ? "TOMORROW" : `IN ${n} DAYS`}</span>
                        <strong>{e.event.name}</strong>
                        <p>
                          {e.venue.name}, {e.venue.city}
                        </p>
                      </div>
                      <time>{monoDate(e.event.startDate).slice(0, 6)}</time>
                    </Link>
                  );
                })}
              </div>
            </section>
          )}

          {entries.length > 0 && (
            <section className="ps-section">
              <SectionTitle title="Recent" href={`/${u}/diary`} link="Open diary" />
              <div className="recent-covers">
                {entries.slice(0, 6).map((e) => (
                  <Link key={e.attendance.id} href={`/${u}/entry/${e.attendance.id}`}>
                    <EntryCover entry={e} fluid />
                    <strong>{e.event.name}</strong>
                    <Stars value={e.review?.rating} compact />
                  </Link>
                ))}
              </div>
            </section>
          )}

          <div className="home-split">
            {memory && (
              <section className="ps-section on-this-day">
                <SectionTitle title={onThisDay.length ? "On this day" : `${MONTHS_LONG[d.getMonth()]}, years ago`} />
                <article>
                  <EntryCover entry={memory} size="sm" />
                  <div>
                    <span>{plural(year - parseDate(memory.event.startDate).getFullYear(), "YEAR", "YEARS")} AGO</span>
                    <strong>{memory.event.name}</strong>
                    <p>
                      {memory.venue.name} · {memory.venue.city}
                    </p>
                    <Link href={`/${u}/entry/${memory.attendance.id}`}>View memory →</Link>
                  </div>
                </article>
              </section>
            )}
            <section className="ps-section">
              <SectionTitle title={`${year} so far`} href={`/${u}/stats/${year}`} link="See stats" />
              <StatStrip
                values={[
                  [stats.totalEvents, "SHOWS"],
                  [stats.uniqueArtists, "ARTISTS"],
                  [stats.cities.length, "CITIES"],
                ]}
              />
            </section>
          </div>
        </>
      )}
    </Screen>
  );
}
