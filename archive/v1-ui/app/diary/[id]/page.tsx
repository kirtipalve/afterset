"use client";

import { AnimatePresence, motion } from "framer-motion";
import { ArrowLeft, Camera, Check, ImagePlus, MapPin, Music2, Pencil, Pin, PinOff, Share2, Trash2, UserPlus, X } from "lucide-react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { Artwork } from "@/components/Artwork";
import { ArtistOrb } from "@/components/blocks";
import { Barcode, typeColor } from "@/components/Ticket";
import { Avatar, Btn, Empty, Kicker, StarInput, Stars, Sticker } from "@/components/ui";
import { flag } from "@/lib/geo";
import { getEntry } from "@/lib/selectors";
import { useStore } from "@/lib/store";
import { EVENT_TYPE_LABEL } from "@/lib/types";
import { cn, daysUntil, fileToDataUrl, fmtRange } from "@/lib/util";

export default function EntryPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const store = useStore();
  const { lib, ready } = store;
  const entry = getEntry(lib, id);
  const [editing, setEditing] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [lightbox, setLightbox] = useState<number | null>(null);
  const [friendQ, setFriendQ] = useState("");
  const [uploading, setUploading] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const stubRef = useRef<HTMLInputElement>(null);

  if (!entry)
    return (
      <div className="mx-auto max-w-3xl px-4 py-16 sm:px-6">
        {ready ? <Empty title="This stub got lost." body="We couldn't find that diary entry. It may have been deleted." action={<Btn href="/diary">Back to the diary</Btn>} /> : <Kicker>Loading…</Kicker>}
      </div>
    );

  const { event, venue, review, attendance, lineup, friends, photos } = entry;
  const planned = attendance.status === "planned";
  const pinned = lib.favourites.includes(attendance.id);
  const seenIds = new Set(entry.artists.map((a) => a.id));
  const color = typeColor(event.type);
  const isMulti = lineup.length > 1;

  const toggleSeen = (artistId: string) => {
    const perf = lib.performances.find((p) => p.eventId === event.id && p.artistId === artistId);
    if (!perf) return;
    const has = attendance.performanceIds.includes(perf.id);
    store.updateAttendance(attendance.id, { performanceIds: has ? attendance.performanceIds.filter((p) => p !== perf.id) : [...attendance.performanceIds, perf.id] });
  };

  const addFriend = (name: string) => {
    if (!name.trim()) return;
    const f = store.addFriend(name);
    if (!attendance.friendIds.includes(f.id)) store.updateAttendance(attendance.id, { friendIds: [...attendance.friendIds, f.id] });
    setFriendQ("");
  };

  const onPhotos = async (files: FileList | null) => {
    if (!files?.length) return;
    setUploading(true);
    try {
      const urls = await Promise.all([...files].slice(0, 8).map((f) => fileToDataUrl(f)));
      await store.addPhotos(attendance.id, urls);
      store.toast(`${urls.length} photo${urls.length > 1 ? "s" : ""} added`);
    } catch {
      store.toast("Couldn't read that image", "pink");
    } finally {
      setUploading(false);
    }
  };

  const onStub = async (files: FileList | null) => {
    const f = files?.[0];
    if (!f) return;
    const url = await fileToDataUrl(f, 900);
    store.updateAttendance(attendance.id, { ticket: { ticketNo: attendance.ticket?.ticketNo ?? "AS-000000", ...attendance.ticket, imageUrl: url } });
    store.toast("Ticket stub saved");
  };

  const share = async () => {
    const url = window.location.href;
    const text = `${event.name}, ${venue.city}. ${review?.favouriteMoment ?? ""}`.trim();
    try {
      if (navigator.share) await navigator.share({ title: event.name, text, url });
      else {
        await navigator.clipboard.writeText(url);
        store.toast("Link copied ✦");
      }
    } catch {
      /* cancelled */
    }
  };

  const friendSuggestions = lib.friends.filter((f) => !attendance.friendIds.includes(f.id) && f.name.toLowerCase().includes(friendQ.toLowerCase())).slice(0, 5);
  const days = daysUntil(event.startDate);

  return (
    <div className="pb-20">
      {/* HERO */}
      <section className="relative h-[62vh] min-h-[440px] overflow-hidden">
        <Artwork seed={event.hue * 13 + 1} hue={event.hue} src={event.imageUrl ?? photos.find((p) => p.url)?.url} alt={event.name} />
        <div className="absolute inset-0 bg-gradient-to-t from-ink via-ink/40 to-ink/10" />
        <div className="absolute inset-x-0 top-0 mx-auto flex max-w-6xl items-center justify-between px-4 pt-4 sm:px-6">
          <button onClick={() => router.back()} className="inline-flex items-center gap-1 rounded-full bg-ink/60 px-3 py-2 text-sm backdrop-blur transition hover:bg-ink">
            <ArrowLeft size={16} /> Back
          </button>
          <button onClick={share} className="inline-flex items-center gap-1 rounded-full bg-ink/60 px-3 py-2 text-sm backdrop-blur transition hover:bg-ink">
            <Share2 size={15} /> Share
          </button>
        </div>
        <div className="absolute inset-x-0 bottom-0 mx-auto max-w-6xl px-4 pb-8 sm:px-6">
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-full px-2.5 py-1 font-mono text-[11px] font-bold uppercase tracking-widest text-ink" style={{ background: color }}>
              {EVENT_TYPE_LABEL[event.type]}
            </span>
            {planned && <Sticker color="lavender">{days > 0 ? `In ${days} days` : "Today"}</Sticker>}
            {pinned && <Sticker color="lime" rotate={3}>Top four</Sticker>}
          </div>
          <motion.h1 initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.8, ease: [0.16, 1, 0.3, 1] }} className="mt-3 font-display text-huge font-extrabold uppercase text-balance">
            {event.name}
          </motion.h1>
          {event.tour && <div className="mt-1 font-serif text-2xl italic text-cream/85">{event.tour}</div>}
          <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-1 font-mono text-xs uppercase tracking-widest text-cream/80">
            <span>{fmtRange(event.startDate, event.endDate)}</span>
            <span className="inline-flex items-center gap-1">
              <MapPin size={12} /> {venue.name}, {venue.city} {flag(venue.countryCode)}
            </span>
          </div>
        </div>
      </section>

      <div className="mx-auto grid max-w-6xl gap-10 px-4 pt-10 sm:px-6 lg:grid-cols-[1fr_340px]">
        <div className="min-w-0 space-y-14">
          {/* Actions */}
          <div className="flex flex-wrap gap-2">
            {planned ? (
              <Btn
                onClick={() => {
                  store.updateAttendance(attendance.id, { status: "attended" });
                  setEditing(true);
                  store.toast("Welcome back. How was it?");
                }}
              >
                <Check size={16} /> I went!
              </Btn>
            ) : (
              <Btn onClick={() => store.toggleFavourite(attendance.id)} variant={pinned ? "lavender" : "ghost"}>
                {pinned ? <PinOff size={15} /> : <Pin size={15} />} {pinned ? "Unpin from top four" : "Pin to top four"}
              </Btn>
            )}
            {!planned && (
              <Btn onClick={() => setEditing((e) => !e)} variant="ghost">
                <Pencil size={15} /> {editing ? "Done" : "Edit memory"}
              </Btn>
            )}
            <Btn onClick={() => fileRef.current?.click()} variant="ghost">
              <ImagePlus size={15} /> {uploading ? "Adding…" : "Add photos"}
            </Btn>
            <input ref={fileRef} type="file" accept="image/*" multiple hidden onChange={(e) => onPhotos(e.target.files)} />
          </div>

          {/* Memory */}
          {!planned && (
            <section>
              <Kicker className="mb-3">The memory</Kicker>
              <AnimatePresence mode="wait" initial={false}>
                {editing ? (
                  <motion.div key="edit" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="space-y-4">
                    <StarInput value={review?.rating} onChange={(v) => store.updateReview(attendance.id, { rating: v })} />
                    <textarea
                      defaultValue={review?.body}
                      onBlur={(e) => store.updateReview(attendance.id, { body: e.target.value.trim() || undefined })}
                      rows={5}
                      placeholder="What do you want to remember?"
                      className="w-full border border-ink-500 bg-ink-800 p-4 font-serif text-xl italic leading-snug outline-none focus:border-lime"
                    />
                    <div className="grid gap-3 sm:grid-cols-2">
                      <input defaultValue={review?.favouriteSong} onBlur={(e) => store.updateReview(attendance.id, { favouriteSong: e.target.value.trim() || undefined })} placeholder="Favourite song" className="h-11 border border-ink-500 bg-ink-800 px-3 outline-none focus:border-lime" />
                      <input defaultValue={review?.favouriteMoment} onBlur={(e) => store.updateReview(attendance.id, { favouriteMoment: e.target.value.trim() || undefined })} placeholder="Favourite moment" className="h-11 border border-ink-500 bg-ink-800 px-3 outline-none focus:border-lime" />
                    </div>
                    <Btn onClick={() => setEditing(false)}>
                      <Check size={15} /> Save
                    </Btn>
                  </motion.div>
                ) : (
                  <motion.div key="view" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
                    {review?.rating ? <Stars value={review.rating} size={22} className="text-lime" /> : null}
                    {review?.body ? (
                      <blockquote className="mt-4 font-serif text-3xl italic leading-[1.15] text-cream sm:text-4xl">“{review.body}”</blockquote>
                    ) : (
                      <button onClick={() => setEditing(true)} className="mt-2 text-left font-serif text-2xl italic text-ink-300 hover:text-cream">
                        Nothing written yet. Tap to remember it →
                      </button>
                    )}
                    {(review?.favouriteSong || review?.favouriteMoment) && (
                      <div className="mt-6 grid gap-3 sm:grid-cols-2">
                        {review.favouriteSong && (
                          <div className="flex items-center gap-3 rounded-[4px] bg-pink p-4 text-ink">
                            <Music2 className="shrink-0" />
                            <div>
                              <Kicker className="text-ink/60">Song of the night</Kicker>
                              <div className="font-display text-xl font-extrabold leading-tight">{review.favouriteSong}</div>
                            </div>
                          </div>
                        )}
                        {review.favouriteMoment && (
                          <div className="rounded-[4px] bg-lavender p-4 text-ink">
                            <Kicker className="text-ink/60">The moment</Kicker>
                            <div className="font-display text-xl font-extrabold leading-tight">{review.favouriteMoment}</div>
                          </div>
                        )}
                      </div>
                    )}
                  </motion.div>
                )}
              </AnimatePresence>
            </section>
          )}

          {/* Lineup */}
          <section>
            <div className="mb-4 flex items-end justify-between">
              <div>
                <Kicker>{isMulti ? (planned ? "Lineup" : `Saw ${seenIds.size} of ${lineup.length} on the lineup`) : "Artist"}</Kicker>
                {isMulti && !planned && <p className="mt-1 text-sm text-ink-300">Tap an artist to mark them seen or unseen. Only sets you saw count towards your stats.</p>}
              </div>
            </div>
            {lineup.length ? (
              <div className="flex flex-wrap gap-4">
                {lineup.map((a) => {
                  const seen = seenIds.has(a.id);
                  return (
                    <div key={a.id} className="relative">
                      <button
                        onClick={() => (isMulti && !planned ? toggleSeen(a.id) : router.push(`/artists/${a.id}`))}
                        className={cn("transition", !seen && !planned && "opacity-35 grayscale hover:opacity-70")}
                        aria-pressed={seen}
                        aria-label={`${a.name}${seen ? ", seen" : ""}`}
                      >
                        <ArtistOrb artist={a} size={96} />
                      </button>
                      {seen && isMulti && !planned && <span className="pointer-events-none absolute right-0 top-0 flex h-6 w-6 items-center justify-center rounded-full bg-lime text-ink ring-2 ring-ink"><Check size={14} strokeWidth={3} /></span>}
                      {seen && (
                        <Link href={`/artists/${a.id}`} className="mt-1 block text-center font-mono text-[10px] uppercase tracking-widest text-ink-300 hover:text-lime">
                          View →
                        </Link>
                      )}
                    </div>
                  );
                })}
              </div>
            ) : (
              <p className="text-ink-300">Lineup not announced yet.</p>
            )}
          </section>

          {/* Photos */}
          <section>
            <div className="mb-4 flex items-center justify-between">
              <Kicker>Camera roll · {photos.length}</Kicker>
              <button onClick={() => fileRef.current?.click()} className="inline-flex items-center gap-1 font-mono text-xs uppercase tracking-widest text-lime">
                <Camera size={13} /> Add
              </button>
            </div>
            {photos.length ? (
              <div className="columns-2 gap-3 sm:columns-3">
                {photos.map((p, i) => (
                  <button key={p.id} onClick={() => setLightbox(i)} className={cn("group relative mb-3 block w-full overflow-hidden rounded-[3px] bg-ink-800", i % 3 === 0 ? "aspect-[3/4]" : i % 3 === 1 ? "aspect-square" : "aspect-[4/5]")} style={{ transform: `rotate(${[-1, 0.8, -0.4][i % 3]}deg)` }}>
                    <Artwork seed={p.artSeed ?? i} hue={(event.hue + i * 40) % 360} src={p.url} alt={p.caption ?? `Photo ${i + 1}`} className="transition duration-500 group-hover:scale-105" />
                  </button>
                ))}
              </div>
            ) : (
              <button onClick={() => fileRef.current?.click()} className="flex w-full flex-col items-center gap-2 border border-dashed border-ink-500 py-12 text-ink-300 transition hover:border-lime hover:text-lime">
                <ImagePlus />
                <span className="text-sm">Drop in your blurry, perfect photos</span>
              </button>
            )}
          </section>
        </div>

        {/* SIDEBAR */}
        <aside className="space-y-8">
          {/* Ticket */}
          <div className="relative overflow-hidden rounded-[6px] bg-cream text-ink">
            <div className="p-5" style={{ background: color }}>
              <div className="flex items-center justify-between font-mono text-[10px] uppercase tracking-[0.2em]">
                <span>Admit one</span>
                <span>{EVENT_TYPE_LABEL[event.type]}</span>
              </div>
              <div className="mt-6 font-display text-3xl font-extrabold leading-[0.9]">{event.name}</div>
            </div>
            <div className="relative border-t-2 border-dashed border-ink/25">
              <span className="absolute -left-2 -top-2 h-4 w-4 rounded-full bg-ink" />
              <span className="absolute -right-2 -top-2 h-4 w-4 rounded-full bg-ink" />
            </div>
            <dl className="grid grid-cols-2 gap-x-4 gap-y-3 p-5 text-sm">
              <Field k="Date" v={fmtRange(event.startDate, event.endDate)} />
              <Field k="Venue" v={venue.name} />
              <Field k="City" v={`${venue.city} ${flag(venue.countryCode)}`} />
              <Field k="On stage" v={entry.performances.find((p) => p.startTime)?.startTime ?? "–"} />
              {attendance.ticket?.section && <Field k="Section" v={attendance.ticket.section} />}
              {attendance.ticket?.price && <Field k="Paid" v={attendance.ticket.price} />}
            </dl>
            <div className="px-5 pb-5">
              <Barcode code={attendance.ticket?.ticketNo ?? attendance.id} className="h-12 text-ink" />
              <div className="mt-1 flex justify-between font-mono text-[10px] tracking-widest text-ink/60">
                <span>{attendance.ticket?.ticketNo}</span>
                <span>AFTERSET</span>
              </div>
            </div>
          </div>
          {attendance.ticket?.imageUrl ? (
            <div className="relative">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={attendance.ticket.imageUrl} alt="Ticket stub" className="w-full rotate-1 rounded-[3px]" />
              <button onClick={() => store.updateAttendance(attendance.id, { ticket: { ...attendance.ticket!, imageUrl: undefined } })} className="absolute right-2 top-2 rounded-full bg-ink/80 p-1.5" aria-label="Remove stub photo">
                <X size={14} />
              </button>
            </div>
          ) : (
            <button onClick={() => stubRef.current?.click()} className="w-full border border-dashed border-ink-500 py-3 font-mono text-xs uppercase tracking-widest text-ink-300 transition hover:border-lime hover:text-lime">
              + Scan your paper stub
            </button>
          )}
          <input ref={stubRef} type="file" accept="image/*" hidden onChange={(e) => onStub(e.target.files)} />

          {/* Friends */}
          <div>
            <Kicker className="mb-3">{planned ? "Going with" : "Went with"}</Kicker>
            <div className="space-y-2">
              {friends.map((f) => (
                <div key={f.id} className="flex items-center gap-3">
                  <Avatar name={f.name} hue={f.hue} size={36} />
                  <div className="min-w-0 flex-1">
                    <div className="truncate font-semibold">{f.name}</div>
                    {f.handle && <div className="font-mono text-xs text-ink-300">@{f.handle}</div>}
                  </div>
                  <button onClick={() => store.updateAttendance(attendance.id, { friendIds: attendance.friendIds.filter((x) => x !== f.id) })} className="rounded-full p-1.5 text-ink-300 hover:bg-ink-700 hover:text-pink" aria-label={`Remove ${f.name}`}>
                    <X size={14} />
                  </button>
                </div>
              ))}
              {!friends.length && <p className="text-sm text-ink-300">Flew solo. Respect.</p>}
            </div>
            <form
              className="relative mt-3"
              onSubmit={(e) => {
                e.preventDefault();
                addFriend(friendQ);
              }}
            >
              <div className="flex items-center border border-ink-500 bg-ink-800 focus-within:border-lime">
                <UserPlus size={15} className="ml-3 text-ink-300" />
                <input value={friendQ} onChange={(e) => setFriendQ(e.target.value)} placeholder="Add a friend" className="h-10 w-full bg-transparent px-2 text-sm outline-none" />
              </div>
              {friendQ && (
                <div className="absolute inset-x-0 top-full z-10 border border-t-0 border-ink-500 bg-ink-800">
                  {friendSuggestions.map((f) => (
                    <button type="button" key={f.id} onClick={() => addFriend(f.name)} className="flex w-full items-center gap-2 px-3 py-2 text-left text-sm hover:bg-ink-700">
                      <Avatar name={f.name} hue={f.hue} size={22} /> {f.name}
                    </button>
                  ))}
                  <button type="submit" className="w-full px-3 py-2 text-left text-sm text-lime hover:bg-ink-700">
                    + Add “{friendQ}”
                  </button>
                </div>
              )}
            </form>
          </div>

          {/* Danger */}
          <div className="border-t border-ink-600 pt-6">
            {confirmDelete ? (
              <div className="space-y-3">
                <p className="text-sm">Delete this night from your diary? Photos and your review go too.</p>
                <div className="flex gap-2">
                  <Btn
                    variant="pink"
                    onClick={() => {
                      store.deleteAttendance(attendance.id);
                      store.toast("Entry deleted", "lavender");
                      router.push("/diary");
                    }}
                  >
                    Delete
                  </Btn>
                  <Btn variant="ghost" onClick={() => setConfirmDelete(false)}>
                    Keep it
                  </Btn>
                </div>
              </div>
            ) : (
              <button onClick={() => setConfirmDelete(true)} className="inline-flex items-center gap-1.5 font-mono text-xs uppercase tracking-widest text-ink-300 hover:text-pink">
                <Trash2 size={13} /> Delete entry
              </button>
            )}
          </div>
        </aside>
      </div>

      {/* Lightbox */}
      <AnimatePresence>
        {lightbox != null && photos[lightbox] && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 z-[80] flex items-center justify-center bg-ink/95 p-4" onClick={() => setLightbox(null)}>
            <motion.div initial={{ scale: 0.9 }} animate={{ scale: 1 }} className="relative aspect-[3/4] max-h-[85vh] w-full max-w-lg overflow-hidden rounded-[4px]" onClick={(e) => e.stopPropagation()}>
              <Artwork seed={photos[lightbox].artSeed ?? lightbox} hue={(event.hue + lightbox * 40) % 360} src={photos[lightbox].url} alt="" />
              <div className="absolute inset-x-0 bottom-0 flex items-center justify-between bg-gradient-to-t from-ink p-4">
                <span className="font-mono text-xs">
                  {lightbox + 1} / {photos.length}
                </span>
                <div className="flex gap-2">
                  <button onClick={() => setLightbox((lightbox - 1 + photos.length) % photos.length)} className="rounded-full bg-ink/70 px-3 py-1.5 text-sm">
                    ←
                  </button>
                  <button onClick={() => setLightbox((lightbox + 1) % photos.length)} className="rounded-full bg-ink/70 px-3 py-1.5 text-sm">
                    →
                  </button>
                  <button
                    onClick={() => {
                      store.removePhoto(photos[lightbox].id);
                      setLightbox(null);
                      store.toast("Photo removed", "lavender");
                    }}
                    className="rounded-full bg-pink px-3 py-1.5 text-sm font-semibold text-ink"
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              </div>
            </motion.div>
            <button onClick={() => setLightbox(null)} className="absolute right-4 top-4 rounded-full bg-ink-700 p-2" aria-label="Close">
              <X />
            </button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function Field({ k, v }: { k: string; v: string }) {
  return (
    <div className="min-w-0">
      <dt className="font-mono text-[10px] uppercase tracking-widest text-ink/50">{k}</dt>
      <dd className="truncate font-semibold">{v}</dd>
    </div>
  );
}
