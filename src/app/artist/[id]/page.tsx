"use client";

import { useParams } from "next/navigation";
import { Loading, NotFoundBlock, Screen } from "@/components/Shell";
import { Btn, ShowRow, StatStrip, monoDate, toneFor } from "@/components/ui";
import { largeArtistImage } from "@/lib/artistImage";
import { catalog } from "@/lib/providers/catalog";
import { getCollection, getPlanned } from "@/lib/selectors";
import { fmtRating } from "@/lib/stats";
import { useStore } from "@/lib/store";
import { cn, initials } from "@/lib/util";

export default function ArtistPage() {
  const { id } = useParams<{ id: string }>();
  const { lib, ready, signedIn, toggleBucket } = useStore();
  if (!ready) return <Loading />;
  const artist = catalog.getArtist(id, lib);
  if (!artist)
    return (
      <Screen>
        <NotFoundBlock />
      </Screen>
    );
  const col = getCollection(lib).find((c) => c.artist.id === id);
  const going = getPlanned(lib).filter((e) => e.artists.some((a) => a.id === id));
  const wanted = lib.bucketList.some((b) => b.artistId === id);
  const u = lib.user.username;
  // Average of per-set ratings where given, else the show ratings
  const setRatings = (col?.entries ?? []).flatMap((e) => e.performances.filter((p) => p.artistId === id).map((p) => e.attendance.sets?.[p.id]?.rating)).filter((r): r is number => !!r);
  const avg = setRatings.length ? setRatings.reduce((a, b) => a + b, 0) / setRatings.length : col?.avgRating;

  return (
    <Screen>
      <div className="entity-hero">
        <div className={cn("artist-photo", `tone-${toneFor(artist.name)}`)} aria-hidden="true" style={artist.imageUrl ? { overflow: "hidden" } : undefined}>
          {artist.imageUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={largeArtistImage(artist.imageUrl)} alt="" style={{ width: "100%", height: "100%", objectFit: "cover" }} />
          ) : (
            <span>{initials(artist.name)}</span>
          )}
        </div>
        <div>
          <h1>{artist.name}</h1>
          <p>{[artist.genre !== "Other" ? artist.genre : null, artist.origin].filter(Boolean).join(" · ") || "Artist"}</p>
          {signedIn && !col && (
            <div className="owner-actions">
              <Btn primary={!wanted} icon={wanted ? "check" : "plus"} onClick={() => toggleBucket(id)}>
                {wanted ? "On your Want to see" : "Want to see"}
              </Btn>
            </div>
          )}
        </div>
      </div>

      {col ? (
        <>
          <section className="ps-section">
            <div className="ps-section-title">
              <h2>You and {artist.name}</h2>
            </div>
            <StatStrip
              values={[
                [col.count, col.count === 1 ? "TIME SEEN" : "TIMES SEEN"],
                [monoDate(col.first.event.startDate), "FIRST"],
                [monoDate(col.last.event.startDate), "LATEST"],
                [fmtRating(avg), setRatings.length ? "AVG SET" : "AVG SHOW"],
              ]}
            />
          </section>
          <section className="ps-section">
            <div className="ps-section-title">
              <h2>Your shows</h2>
            </div>
            {col.entries.map((e) => (
              <ShowRow key={e.attendance.id} entry={e} href={`/${u}/entry/${e.attendance.id}`} meta={`${monoDate(e.event.startDate)} · ${[e.venue?.name, e.place.city].filter(Boolean).join(", ")}`} />
            ))}
          </section>
        </>
      ) : (
        <section className="ps-section">
          <p className="hint-line">You haven’t seen {artist.name} yet.</p>
        </section>
      )}
      {going.length > 0 && (
        <section className="ps-section">
          <div className="ps-section-title">
            <h2>Going</h2>
          </div>
          {going.map((e) => (
            <ShowRow key={e.attendance.id} entry={e} href={`/${u}/entry/${e.attendance.id}`} meta={`${monoDate(e.event.startDate)} · ${e.venue?.name ?? e.place.city}`} />
          ))}
        </section>
      )}
    </Screen>
  );
}
