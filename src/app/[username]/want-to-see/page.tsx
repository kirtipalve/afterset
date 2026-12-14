"use client";

import Link from "next/link";
import { useState } from "react";
import { ProfilePage } from "@/components/Profile";
import { Empty, Icon, toneFor } from "@/components/ui";
import { getCollection, getPlanned } from "@/lib/selectors";
import { useStore } from "@/lib/store";
import { cn, initials, plural } from "@/lib/util";

export default function WantToSee() {
  const store = useStore();
  const [name, setName] = useState("");
  const [showSeen, setShowSeen] = useState(false);
  return (
    <ProfilePage tab="Want to see">
      {({ lib, owner }) => {
        const seenIds = new Set(getCollection(lib).map((c) => c.artist.id));
        const goingIds = new Set(getPlanned(lib).flatMap((e) => e.artists.map((a) => a.id)));
        const rows = lib.bucketList
          .map((b) => ({ b, a: lib.artists.find((x) => x.id === b.artistId) }))
          .filter((r) => r.a)
          .sort((x, y) => x.b.priority - y.b.priority);
        const want = rows.filter((r) => !seenIds.has(r.a!.id));
        const seen = rows.filter((r) => seenIds.has(r.a!.id));
        const Row = ({ b, a }: (typeof rows)[number]) => (
          <article key={b.id}>
            <Link href={`/artist/${a!.id}`} className={cn("artist-thumb", `tone-${toneFor(a!.name)}`)} aria-hidden="true" tabIndex={-1}>
              {initials(a!.name)}
            </Link>
            <div>
              <Link href={`/artist/${a!.id}`}>
                <strong>{a!.name}</strong>
              </Link>
              {owner ? (
                <input className="inline-note" defaultValue={b.note ?? ""} placeholder="Add a note…" aria-label={`Note for ${a!.name}`} onBlur={(e) => e.target.value !== (b.note ?? "") && store.updateBucket(b.id, { note: e.target.value || undefined })} />
              ) : (
                b.note && <p>{b.note}</p>
              )}
            </div>
            {goingIds.has(a!.id) && !seenIds.has(a!.id) && <b>GOING</b>}
            {owner ? (
              <span className="priority" role="group" aria-label="Priority">
                {[1, 2, 3].map((n) => (
                  <button type="button" key={n} aria-label={`Priority ${n}`} aria-pressed={4 - b.priority >= n} onClick={() => store.updateBucket(b.id, { priority: (4 - n) as 1 | 2 | 3 })}>
                    <i className={4 - b.priority >= n ? "active" : ""} />
                  </button>
                ))}
              </span>
            ) : (
              <span>
                {[1, 2, 3].map((n) => (
                  <i className={4 - b.priority >= n ? "active" : ""} key={n} />
                ))}
              </span>
            )}
            {owner && (
              <button type="button" className="row-remove" aria-label={`Remove ${a!.name}`} onClick={() => store.toggleBucket(a!.id)}>
                <Icon name="close" size={14} />
              </button>
            )}
          </article>
        );
        return (
          <>
            <div className="ps-page-head">
              <div>
                <h1>Want to see</h1>
                <p>{plural(want.length, "artist")}</p>
              </div>
            </div>
            {owner && (
              <form
                className="add-artist"
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!name.trim()) return;
                  store.addBucketArtist(name.trim(), "Other");
                  store.toast("Added to Want to see", "ok", name.trim());
                  setName("");
                }}
              >
                <Icon name="plus" />
                <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Add an artist" aria-label="Add an artist" />
              </form>
            )}
            {want.length === 0 && seen.length === 0 ? (
              <Empty icon="user" title="Who’s next?" body="Keep a quiet list of the artists you still need to see." />
            ) : (
              <div className="want-list">{want.map(Row)}</div>
            )}
            {seen.length > 0 && (
              <>
                <button type="button" className="collapsed" onClick={() => setShowSeen(!showSeen)} aria-expanded={showSeen}>
                  Seen <Icon name="check" size={13} /> <span>({seen.length})</span>
                  <b>
                    <Icon name={showSeen ? "up" : "down"} size={14} />
                  </b>
                </button>
                {showSeen && <div className="want-list seen">{seen.map(Row)}</div>}
              </>
            )}
          </>
        );
      }}
    </ProfilePage>
  );
}
