"use client";

import { useParams } from "next/navigation";
import { Loading, NotFoundBlock, Screen } from "@/components/Shell";
import { PageHead, ShowRow, StatStrip, monoDate } from "@/components/ui";
import { flag } from "@/lib/geo";
import { catalog } from "@/lib/providers/catalog";
import { getEntries } from "@/lib/selectors";
import { fmtRating } from "@/lib/stats";
import { useStore } from "@/lib/store";

export default function VenuePage() {
  const { id } = useParams<{ id: string }>();
  const { lib, ready } = useStore();
  if (!ready) return <Loading />;
  const venue = catalog.getVenue(id, lib);
  if (!venue)
    return (
      <Screen>
        <NotFoundBlock />
      </Screen>
    );
  const here = getEntries(lib).filter((e) => e.venue?.id === id);
  const rated = here.map((e) => e.review?.rating).filter((r): r is number => !!r);
  const avg = rated.length ? rated.reduce((a, b) => a + b, 0) / rated.length : null;
  const u = lib.user.username;
  const hasCoords = venue.lat !== 0 || venue.lng !== 0;

  return (
    <Screen>
      <PageHead eyebrow="VENUE" title={venue.name}>
        <p className="subcopy">
          {venue.city}, {venue.country} {flag(venue.countryCode)}
        </p>
      </PageHead>
      {hasCoords && (
        <a className="map-panel venue-map" href={`https://www.openstreetmap.org/?mlat=${venue.lat}&mlon=${venue.lng}#map=13/${venue.lat}/${venue.lng}`} target="_blank" rel="noreferrer" aria-label={`Open ${venue.name} on a map`}>
          <span className="pin" aria-hidden="true">
            ●
          </span>
          <i>{venue.city.toUpperCase()}</i>
          <b>
            {venue.lat.toFixed(3)}, {venue.lng.toFixed(3)} · OPEN MAP ↗
          </b>
        </a>
      )}
      <StatStrip
        values={[
          [here.length, here.length === 1 ? "VISIT" : "VISITS"],
          [fmtRating(avg), "AVG RATING"],
          [here.length ? monoDate(here[here.length - 1].event.startDate) : "–", "FIRST VISIT"],
        ]}
      />
      <section className="ps-section">
        <div className="ps-section-title">
          <h2>Your shows here</h2>
        </div>
        {here.length === 0 && <p className="hint-line">No shows here yet.</p>}
        {here.map((e) => (
          <ShowRow key={e.attendance.id} entry={e} href={`/${u}/entry/${e.attendance.id}`} meta={`${monoDate(e.event.startDate)}${e.event.tour ? ` · ${e.event.tour}` : ""}`} />
        ))}
      </section>
    </Screen>
  );
}
