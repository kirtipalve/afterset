"use client";

import Link from "next/link";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { ProfilePage } from "@/components/Profile";
import { NotFoundBlock } from "@/components/Shell";
import { EntryFitCheck } from "@/components/figma/FitCheck";
import { Avatar, Btn, EntryCover, Field, Heart, Icon, StarInput, Stars, TagField, TextArea, Toggle, photoStyle } from "@/components/ui";
import { getEntry } from "@/lib/selectors";
import { useStore } from "@/lib/store";
import { EVENT_TYPE_LABEL, type Entry, type Library, type SetNote } from "@/lib/types";
import { cn, fileToDataUrl, fmtDate, fmtRange, todayISO } from "@/lib/util";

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
  const [listMenu, setListMenu] = useState(false);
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
              <div className="menu-wrap">
                <Btn icon="list" onClick={() => setListMenu(!listMenu)}>
                  Add to list
                </Btn>
                {listMenu && (
                  <div className="menu" role="menu">
                    {lib.lists.map((l) => (
                      <button
                        type="button"
                        role="menuitem"
                        key={l.id}
                        onClick={() => {
                          store.addToList(l.id, e.attendance.id);
                          setListMenu(false);
                        }}
                      >
                        {l.title}
                      </button>
                    ))}
                    <Link role="menuitem" href={`/${u}/list/new?add=${e.attendance.id}`}>
                      + New list
                    </Link>
                  </div>
                )}
              </div>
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

function EditEntry({ e, lib, onDone }: { e: Entry; lib: Library; onDone: () => void }) {
  const store = useStore();
  const past = (e.event.endDate ?? e.event.startDate) <= todayISO();
  const [attended, setAttended] = useState(e.attendance.status === "attended");
  const [rating, setRating] = useState(e.review?.rating);
  const [liked, setLiked] = useState(!!e.attendance.liked);
  const [body, setBody] = useState(e.review?.body ?? "");
  const [tags, setTags] = useState(e.attendance.tags ?? []);
  const [friends, setFriends] = useState(e.friends.map((f) => f.name));
  const [price, setPrice] = useState(e.attendance.ticket?.price ?? "");
  const [section, setSection] = useState(e.attendance.ticket?.section ?? "");
  const lineup = lib.performances.filter((p) => p.eventId === e.event.id);
  const [seen, setSeen] = useState(e.attendance.performanceIds);
  const [sets, setSets] = useState<Record<string, SetNote>>(e.attendance.sets ?? {});
  const [rateSets, setRateSets] = useState(Object.keys(e.attendance.sets ?? {}).length > 0);
  const [date, setDate] = useState(e.event.startDate);
  const [dateError, setDateError] = useState("");

  const save = () => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return setDateError("Choose a date.");
    if (attended && date > todayISO()) return setDateError("A show you went to can’t be in the future. Change the date, or keep it as Going.");
    if (date !== e.event.startDate) store.setEventDate(e.event.id, date);
    const cleanSets: Record<string, SetNote> = {};
    if (rateSets) for (const pid of seen) if (sets[pid]?.rating || sets[pid]?.note?.trim()) cleanSets[pid] = { rating: sets[pid].rating, note: sets[pid].note?.trim() || undefined };
    store.updateAttendance(e.attendance.id, {
      status: attended ? "attended" : "planned",
      liked,
      tags,
      performanceIds: seen,
      sets: Object.keys(cleanSets).length ? cleanSets : undefined,
      ticket: { ...(e.attendance.ticket ?? { ticketNo: "" }), price: price || undefined, section: section || undefined },
    });
    store.setFriendsByName(e.attendance.id, friends);
    if (attended) store.updateReview(e.attendance.id, { rating, body: body.trim() || undefined });
    store.toast("Entry saved", "ok", e.event.name);
    onDone();
  };

  return (
    <div className="narrow-page">
      <div className="ps-page-head">
        <div>
          <span className="ps-kicker">EDIT ENTRY</span>
          <h1>{e.event.name}</h1>
          <p>
            {fmtDate(e.event.startDate)} · {e.venue?.name ?? e.place.city}
          </p>
        </div>
      </div>
      <div className="form-stack">
        <label className="ps-field">
          <span>{e.event.endDate && e.event.endDate !== e.event.startDate ? "FIRST DAY" : "DATE"}</span>
          <input type="date" value={date} required max={attended ? todayISO() : undefined} onChange={(ev) => { setDate(ev.target.value); setDateError(""); }} />
          {dateError && <small role="alert" style={{ color: "#f6b4c8" }}>{dateError}</small>}
        </label>
        {!attended && past && <Toggle title="I went" hint="Move this from Going to your diary" checked={attended} onChange={setAttended} />}
        {attended && (
          <>
            <div className="entry-rating">
              <div>
                <span>YOUR RATING</span>
                <StarInput value={rating} onChange={setRating} />
              </div>
              <Heart on={liked} onClick={() => setLiked(!liked)} />
            </div>
            <TextArea label="REVIEW" value={body} onChange={setBody} placeholder="Write about it…" />
          </>
        )}
        {lineup.length > 0 && (
          <div className="ps-field">
            <span>{attended ? "SETS YOU SAW" : "SEEING"}</span>
            <div className="check-list">
              {lineup.map((p) => {
                const a = lib.artists.find((x) => x.id === p.artistId);
                if (!a) return null;
                const on = seen.includes(p.id);
                return (
                  <div key={p.id} className="check-item">
                    <button type="button" role="checkbox" aria-checked={on} onClick={() => setSeen(on ? seen.filter((x) => x !== p.id) : [...seen, p.id])}>
                      <i className={on ? "checked" : ""}>{on && <Icon name="check" size={13} />}</i>
                      <span>
                        <strong>{a.name}</strong>
                      </span>
                    </button>
                    {rateSets && on && attended && (
                      <div className="set-rate">
                        <StarInput size={18} label={`Rating for ${a.name}`} value={sets[p.id]?.rating} onChange={(v) => setSets({ ...sets, [p.id]: { ...sets[p.id], rating: v } })} />
                        <input placeholder="Note (optional)" aria-label={`Note for ${a.name}`} value={sets[p.id]?.note ?? ""} onChange={(ev) => setSets({ ...sets, [p.id]: { ...sets[p.id], note: ev.target.value } })} />
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
            {attended && <Toggle title="Rate sets" hint="Add individual ratings and notes" checked={rateSets} onChange={setRateSets} />}
          </div>
        )}
        <TagField label="TAGS" values={tags} onChange={setTags} suggestions={[...new Set(lib.attendances.flatMap((a) => a.tags ?? []))]} />
        <TagField label="WENT WITH" values={friends} onChange={setFriends} suggestions={lib.friends.map((f) => f.name)} placeholder="Add a name…" />
        <div className="two-fields">
          <Field label="TICKET PRICE" value={price} onChange={setPrice} />
          <Field label="SECTION" value={section} onChange={setSection} />
        </div>
        <div className="flow-footer">
          <Btn onClick={onDone}>Cancel</Btn>
          <Btn primary onClick={save} disabled={lineup.length > 0 && seen.length === 0}>
            Save entry
          </Btn>
        </div>
      </div>
    </div>
  );
}

