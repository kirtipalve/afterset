"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { Loading, NotFoundBlock, Screen } from "@/components/Shell";
import { Btn, Cover, Icon, Stars, toneFor } from "@/components/ui";
import { catalog } from "@/lib/providers/catalog";
import { getEntry } from "@/lib/selectors";
import { useStore } from "@/lib/store";
import { EVENT_TYPE_LABEL } from "@/lib/types";
import { cn, fmtDate, fmtRange, initials, todayISO } from "@/lib/util";

export default function ShowPage() {
  const { id } = useParams<{ id: string }>();
  const { lib, ready, signedIn } = useStore();
  if (!ready) return <Loading />;
  const ev = catalog.getEvent(id, lib);
  if (!ev)
    return (
      <Screen>
        <NotFoundBlock />
      </Screen>
    );
  const att = lib.attendances.find((a) => a.eventId === id);
  const entry = att ? getEntry(lib, att.id) : undefined;
  const seen = new Set(entry?.artists.map((a) => a.id));
  const future = ev.event.startDate > todayISO();
  const u = lib.user.username;

  return (
    <Screen>
      <div className="entity-hero">
        <div className="entity-cover">
          <Cover title={ev.event.name} date={ev.event.startDate} city={ev.place.city} size="md" />
        </div>
        <div>
          <span className="type-badge">{EVENT_TYPE_LABEL[ev.event.type].toUpperCase()}</span>
          <h1>{ev.event.name}</h1>
          <p>
            {fmtRange(ev.event.startDate, ev.event.endDate)} ·{" "}
            {ev.venue && (
              <>
                <Link href={`/venue/${ev.venue.id}`} className="inline-link">
                  {ev.venue.name}
                </Link>
                ,{" "}
              </>
            )}
            {[ev.place.city, ev.place.country].filter(Boolean).join(", ")}
          </p>
          {ev.event.tour && <p className="tour">{ev.event.tour}</p>}
        </div>
      </div>

      {entry && signedIn ? (
        <article className="your-entry">
          <span>
            <Icon name="check" size={15} />
          </span>
          <div>
            <strong>{entry.attendance.status === "planned" ? "You’re going" : "You went"}</strong>
            <p>{entry.review?.rating ? `Rated ${entry.review.rating} stars · ${fmtDate(ev.event.startDate)}` : fmtDate(ev.event.startDate)}</p>
          </div>
          <Stars value={entry.review?.rating} compact />
          <Link href={`/${u}/entry/${entry.attendance.id}`}>View entry →</Link>
        </article>
      ) : (
        <div className="show-actions">
          <Btn primary icon="plus" href={`/add?event=${encodeURIComponent(id)}`}>
            {future ? "Mark as going" : "Add to diary"}
          </Btn>
        </div>
      )}

      {ev.artists.length > 0 && (
        <section className="ps-section">
          <div className="ps-section-title">
            <h2>Lineup</h2>
          </div>
          <div className="lineup-grid">
            {ev.artists.map((a) => (
              <Link key={a.id} href={`/artist/${a.id}`}>
                <i className={cn(`tone-${toneFor(a.name)}`)}>
                  {initials(a.name)}
                  {seen.has(a.id) && (
                    <span>
                      <Icon name="check" size={10} />
                    </span>
                  )}
                </i>
                <strong>{a.name}</strong>
                <small>{seen.has(a.id) ? "YOU SAW" : "LINEUP"}</small>
              </Link>
            ))}
          </div>
        </section>
      )}
      {id.startsWith("sfm-") && (
        <p className="attribution">
          Show data from{" "}
          <a href="https://www.setlist.fm" target="_blank" rel="noreferrer">
            setlist.fm
          </a>
        </p>
      )}
    </Screen>
  );
}
