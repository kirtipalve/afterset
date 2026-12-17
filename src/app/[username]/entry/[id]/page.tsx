"use client";

import Link from "next/link";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { ProfilePage } from "@/components/Profile";
import { NotFoundBlock } from "@/components/Shell";
import { EditEntry } from "@/components/figma/EditEntry";
import { EntryFitCheck } from "@/components/figma/FitCheck";
import { Avatar, Btn, EntryCover, Heart, Icon, Stars, photoStyle } from "@/components/ui";
import { getEntry } from "@/lib/selectors";
import { useStore } from "@/lib/store";
import { EVENT_TYPE_LABEL, type Entry, type Library } from "@/lib/types";
import { cn, fileToDataUrl, fmtRange } from "@/lib/util";

export default function EntryPage() {
  const { id } = useParams<{ id: string }>();
  return (
    <ProfilePage>
      {({ lib, owner, u }) => {
        const e = getEntry(lib, id);
        if (!e) return <NotFoundBlock title="This entry isn’t in the diary." />;
        return (
          <Suspense>
            <EntryView lib={lib} e={e} owner={owner} u={u} />
          </Suspense>
        );
      }}
    </ProfilePage>
  );
}

function EntryView({ lib, e, owner, u }: { lib: Library; e: Entry; owner: boolean; u: string }) {
  const store = useStore();
  const router = useRouter();
  const sp = useSearchParams();
  const [editing, setEditing] = useState(owner && sp.get("edit") === "1");
  const [open, setOpen] = useState<string | null>(null);
  const going = e.attendance.status === "planned";
  const pinned = lib.favourites.includes(e.attendance.id);
  const sets = e.attendance.sets ?? {};

  if (editing) return <EditEntry e={e} lib={lib} onDone={() => setEditing(false)} />;

  const share = async () => {
    const url = `${window.location.origin}/${u}/entry/${e.attendance.id}`;
    try {
      if (navigator.share) await navigator.share({ title: `${e.event.name} · Afterset`, url });
      else {
        await navigator.clipboard.writeText(url);
        store.toast("Link copied", "ok", url);
      }
    } catch {
      /* share sheet dismissed */
    }
  };

  return (
    <div className="entry-page">
      <div className="entry-hero">
        <EntryCover entry={e} size="lg" />
        <div>
          <span className="ps-kicker">{going ? "GOING" : `${lib.user.displayName.split(" ")[0].toUpperCase()}’S ENTRY`}</span>
          <h1>{e.event.name}</h1>
          <p>
            {fmtRange(e.event.startDate, e.event.endDate)} ·{" "}
            {e.venue && (
              <>
                <Link href={`/venue/${e.venue.id}`} className="inline-link">
                  {e.venue.name}
                </Link>
                ,{" "}
              </>
            )}
            {[e.place.city, e.place.country].filter(Boolean).join(", ")}
          </p>
          <div className="entry-meta">
            {e.review?.rating ? <Stars value={e.review.rating} showValue /> : null}
            {e.attendance.liked && <Heart on big />}
            <span className="type-badge">{EVENT_TYPE_LABEL[e.event.type].toUpperCase()}</span>
          </div>
          <div className="owner-actions">
            {owner && (
              <Btn icon="edit" onClick={() => setEditing(true)}>
                Edit
              </Btn>
            )}
            {owner && !going && (
              <Btn icon="pin" onClick={() => store.toggleFavourite(e.attendance.id)}>
                {pinned ? "Unpin" : "Pin to top four"}
              </Btn>
            )}
            <Btn icon="share" onClick={share}>
              Share
            </Btn>
          </div>
        </div>
      </div>

      {e.review?.body && <p className="big-review">{e.review.body}</p>}
      {going && <p className="big-review muted">In {Math.max(0, Math.round((new Date(e.event.startDate).getTime() - Date.now()) / 86400000))} days. Add your rating and review after the night.</p>}

      {e.artists.length > 0 && (
        <section className="ps-section">
          <div className="ps-section-title">
            <h2>{going ? "Seeing" : e.artists.length === 1 ? "Set" : "Sets"}</h2>
          </div>
          <div className="set-accordion">
            {e.performances.map((p, i) => {
              const a = lib.artists.find((x) => x.id === p.artistId);
              if (!a) return null;
              const n = sets[p.id];
              return (
                <div key={p.id}>
                  <button type="button" onClick={() => setOpen(open === p.id ? null : p.id)} aria-expanded={open === p.id}>
                    <span>{String(i + 1).padStart(2, "0")}</span>
                    <strong>{a.name}</strong>
                    {n?.rating ? <Stars value={n.rating} compact /> : <i />}
                    <Icon name="chevron" size={16} />
                  </button>
                  {open === p.id && (
                    <div className="setlist">
                      {n?.note ? <p>{n.note}</p> : <p>No note for this set.</p>}
                      <Link href={`/artist/${a.id}`} className="inline-link">
                        {a.name}: every time you’ve seen them →
                      </Link>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      )}

      {(e.photos.length > 0 || owner) && !going && (
        <section className="ps-section">
          <div className="ps-section-title">
            <h2>Photos</h2>
          </div>
          <Photos e={e} owner={owner} />
        </section>
      )}

      {(e.fits.some((p) => p.url) || owner) && !going && (
        <section className="ps-section" aria-label="Fit Check">
          <div className="ps-section-title">
            <h2>Fit Check</h2>
          </div>
          <EntryFitCheck e={e} owner={owner} />
        </section>
      )}

      <section className="ps-section details">
        <div className="ps-section-title">
          <h2>Details</h2>
        </div>
        <dl>
          <div>
            <dt>WENT WITH</dt>
            <dd>
              {e.friends.length ? (
                <>
                  {e.friends.slice(0, 3).map((f) => (
                    <span key={f.id} className="mini-avatar">
                      <Avatar name={f.name} />
                    </span>
                  ))}
                  {e.friends.map((f) => f.name.split(" ")[0]).join(", ")}
                </>
              ) : (
                "Solo"
              )}
            </dd>
          </div>
          <div>
            <dt>TICKET</dt>
            <dd>{[e.attendance.ticket?.price, e.attendance.ticket?.section].filter(Boolean).join(" · ") || "–"}</dd>
          </div>
          <div>
            <dt>TAGS</dt>
            <dd className="tag-dd">
              {(e.attendance.tags ?? []).length
                ? e.attendance.tags!.map((t) => (
                    <Link key={t} href={`/${u}/diary?tag=${encodeURIComponent(t)}`}>
                      <i>{t}</i>
                    </Link>
                  ))
                : "–"}
            </dd>
          </div>
        </dl>
        <div className="details-foot">
          <Link href={`/show/${e.event.id}`}>Show details →</Link>
          {owner && (
            <button
              type="button"
              className="danger-link"
              onClick={() => {
                if (!confirm(`Delete your entry for ${e.event.name}? This can’t be undone.`)) return;
                store.deleteAttendance(e.attendance.id);
                store.toast("Entry deleted", "ok", e.event.name);
                router.replace(`/${u}/diary`);
              }}
            >
              Delete entry
            </button>
          )}
        </div>
      </section>
    </div>
  );
}

function Photos({ e, owner }: { e: Entry; owner: boolean }) {
  const store = useStore();
  const [busy, setBusy] = useState(false);
  return (
    <>
      {e.photos.length > 0 && (
        <div className={cn("entry-photos", `n${Math.min(e.photos.length, 3)}`)}>
          {e.photos.map((p) => (
            <div key={p.id} style={photoStyle(p)} className="photo-cell">
              {owner && (
                <span className="photo-actions">
                  <button type="button" onClick={() => store.updateAttendance(e.attendance.id, { coverPhotoId: e.attendance.coverPhotoId === p.id ? undefined : p.id })}>
                    {e.attendance.coverPhotoId === p.id ? "Cover ✓" : "Use as cover"}
                  </button>
                  <button type="button" aria-label="Remove photo" onClick={() => store.removePhoto(p.id)}>
                    <Icon name="trash" size={14} />
                  </button>
                </span>
              )}
            </div>
          ))}
        </div>
      )}
      {owner && (
        <label className="ps-btn upload-btn">
          <Icon name="upload" size={16} />
          {busy ? "Adding…" : "Add photos"}
          <input
            type="file"
            accept="image/*"
            multiple
            className="sr-only"
            onChange={async (ev) => {
              const files = [...(ev.target.files ?? [])].slice(0, 6);
              if (!files.length) return;
              setBusy(true);
              const urls = await Promise.all(files.map((f) => fileToDataUrl(f)));
              await store.addPhotos(e.attendance.id, urls);
              setBusy(false);
              ev.target.value = "";
            }}
          />
        </label>
      )}
    </>
  );
}


