"use client";

import Link from "next/link";
import { ProfilePage } from "@/components/Profile";
import { ProfileSocial } from "@/components/figma/Social";
import { Avatar, Btn, Cover, EntryCover, SectionTitle, StatStrip, Stars } from "@/components/ui";
import { getEntries, getEntry } from "@/lib/selectors";
import { musicDna } from "@/lib/insights";
import { computeStats } from "@/lib/stats";
import { useStore } from "@/lib/store";

export default function Profile() {
  const { toast } = useStore();
  return (
    <ProfilePage>
      {({ lib, owner, u, summary, onAccessChange }) => {
        const entries = getEntries(lib);
        const stats = computeStats(lib);
        const dna = musicDna(lib);
        const festivals = entries.filter((e) => e.event.type === "festival").length;
        const top = lib.favourites.map((id) => getEntry(lib, id)).filter((e) => !!e);
        const reviews = entries.filter((e) => e.review?.body).slice(0, 3);
        const lists = (owner ? lib.lists : lib.lists.filter((l) => l.isPublic)).slice(0, 3);
        return (
          <>
            <div className="profile-head">
              <Avatar name={lib.user.displayName} url={lib.user.avatarUrl} size="lg" />
              <div>
                <span>
                  @{u}
                  {lib.user.homeCity ? ` · ${lib.user.homeCity}` : ""}
                </span>
                <h1>{lib.user.displayName}</h1>
                {lib.user.bio && <p>{lib.user.bio}</p>}
                {summary && <ProfileSocial summary={summary} owner={owner} onAccessChange={onAccessChange} />}
              </div>
              <div className="profile-actions">
                {owner && <Btn href="/settings">Edit profile</Btn>}
                <Btn
                  icon="share"
                  onClick={async () => {
                    const url = `${window.location.origin}/${u}`;
                    try {
                      await navigator.clipboard.writeText(url);
                      toast("Link copied", "ok", url);
                    } catch {
                      toast("Copy this link", "ok", url);
                    }
                  }}
                >
                  Share
                </Btn>
              </div>
            </div>
            <StatStrip
              values={[
                [entries.length, "SHOWS"],
                [stats.uniqueArtists, "ARTISTS"],
                [festivals, festivals === 1 ? "FESTIVAL" : "FESTIVALS"],
              ]}
            />

            <section className="ps-section">
              <SectionTitle title="Music identity" href={`/${u}/stats`} link="Music DNA" />
              {entries.length ? (
                <>
                  {dna.archetype && (
                    <p className="identity-line">
                      <strong>{dna.archetype.name}</strong> · {dna.archetype.tagline}
                    </p>
                  )}
                  <div className="city-totals">
                    {stats.genres.slice(0, 3).map((g) => (
                      <span key={g.genre}>
                        {g.genre} <b>{Math.round(g.share * 100)}%</b>
                      </span>
                    ))}
                    {stats.mostSeenArtist && (
                      <span>
                        Most seen: {stats.mostSeenArtist.item.name} <b>×{stats.mostSeenArtist.count}</b>
                      </span>
                    )}
                  </div>
                </>
              ) : (
                <p className="hint-line">Log a few shows and your music identity takes shape here.</p>
              )}
            </section>

            <section className="ps-section">
              <SectionTitle title="Highlights" />
              {top.length ? (
                <div className="top-four">
                  {top.map((e) => (
                    <Link key={e.attendance.id} href={`/${u}/entry/${e.attendance.id}`} aria-label={e.event.name}>
                      <EntryCover entry={e} fluid />
                    </Link>
                  ))}
                  {owner && top.length < 4 && Array.from({ length: 4 - top.length }, (_, i) => <div key={i} className="slot-empty">Pin a show from any entry</div>)}
                </div>
              ) : owner ? (
                <p className="hint-line">Pin up to four shows from their entry pages. They show here, first thing people see.</p>
              ) : (
                <p className="hint-line">Nothing pinned yet.</p>
              )}
            </section>

            <section className="ps-section">
              <SectionTitle title="Recent shows" href={`/${u}/diary`} link="Open diary" />
              {entries.length ? (
                <div className="recent-covers compact">
                  {entries.slice(0, 8).map((e) => (
                    <Link key={e.attendance.id} href={`/${u}/entry/${e.attendance.id}`} aria-label={e.event.name}>
                      <EntryCover entry={e} fluid />
                      <Stars value={e.review?.rating} compact />
                    </Link>
                  ))}
                </div>
              ) : (
                <p className="hint-line">No shows yet.</p>
              )}
            </section>

            <div className="profile-columns">
              <section className="ps-section">
                <SectionTitle title="Recent reviews" href={`/${u}/reviews`} link="All reviews" />
                {reviews.length === 0 && <p className="hint-line">No reviews yet.</p>}
                {reviews.map((e) => (
                  <Link className="review-card" key={e.attendance.id} href={`/${u}/entry/${e.attendance.id}`}>
                    <EntryCover entry={e} size="xs" />
                    <div>
                      <strong>{e.event.name}</strong>
                      <Stars value={e.review?.rating} compact />
                      <p>{e.review?.body}</p>
                    </div>
                  </Link>
                ))}
              </section>
              <section className="ps-section">
                <SectionTitle title="Lists" href={`/${u}/lists`} link="All lists" />
                {lists.length === 0 && <p className="hint-line">No lists yet.</p>}
                {lists.map((l) => {
                  const items = l.items.map((i) => getEntry(lib, i.attendanceId)).filter((e) => !!e);
                  return (
                    <Link className="list-card" key={l.id} href={`/${u}/list/${l.slug}`}>
                      <div>
                        {items.slice(0, 4).map((e) => (
                          <EntryCover key={e.attendance.id} entry={e} size="xs" />
                        ))}
                        {items.length === 0 && <Cover title={l.title} size="xs" />}
                      </div>
                      <span>
                        <strong>{l.title}</strong>
                        <small>
                          {items.length} {items.length === 1 ? "show" : "shows"}
                          {l.ranked ? " · Ranked" : ""}
                          {!l.isPublic ? " · Private" : ""}
                        </small>
                      </span>
                    </Link>
                  );
                })}
              </section>
            </div>
          </>
        );
      }}
    </ProfilePage>
  );
}
