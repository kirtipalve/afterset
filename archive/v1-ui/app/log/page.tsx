"use client";

import { AnimatePresence, motion } from "framer-motion";
import { ArrowLeft, Check, ChevronDown, ImagePlus, Search, X } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import { Artwork } from "@/components/Artwork";
import { ArtistOrb } from "@/components/blocks";
import { typeColor } from "@/components/Ticket";
import { Avatar, Btn, Chip, Kicker, StarInput } from "@/components/ui";
import { flag, searchPlaces } from "@/lib/geo";
import { catalog } from "@/lib/providers/catalog";
import type { CatalogEvent } from "@/lib/providers/types";
import { GENRE_COLORS } from "@/lib/stats";
import { useStore } from "@/lib/store";
import { EVENT_TYPE_LABEL, type Artist, type AttendanceStatus, type EventType, type Genre } from "@/lib/types";
import { cn, fileToDataUrl, fmtRange, todayISO } from "@/lib/util";

export default function LogPage() {
  return (
    <Suspense>
      <Log />
    </Suspense>
  );
}

type Stage = "search" | "details";

function Log() {
  const { lib, logExperience, toast } = useStore();
  const router = useRouter();
  const params = useSearchParams();
  const [status, setStatus] = useState<AttendanceStatus>(params.get("status") === "planned" ? "planned" : "attended");
  const [stage, setStage] = useState<Stage>("search");
  const [q, setQ] = useState(params.get("q") ?? "");
  const [results, setResults] = useState<CatalogEvent[]>([]);
  const [picked, setPicked] = useState<CatalogEvent | null>(null);
  const [manual, setManual] = useState(false);

  // shared detail state
  const [seen, setSeen] = useState<Set<string>>(new Set());
  const [rating, setRating] = useState<number | undefined>();
  const [body, setBody] = useState("");
  const [song, setSong] = useState("");
  const [moment, setMoment] = useState("");
  const [friendIds, setFriendIds] = useState<string[]>([]);
  const [newFriends, setNewFriends] = useState<string[]>([]);
  const [friendQ, setFriendQ] = useState("");
  const [photos, setPhotos] = useState<string[]>([]);
  const [more, setMore] = useState(false);
  const [saving, setSaving] = useState(false);
  const [done, setDone] = useState<string | null>(null);

  // manual state
  const [m, setM] = useState({ name: "", type: "concert" as EventType, date: "", endDate: "", venueName: "", city: "", genre: "Indie Electronic" as Genre });
  const [artistNames, setArtistNames] = useState<string[]>([]);
  const [artistQ, setArtistQ] = useState("");
  const [artistHits, setArtistHits] = useState<Artist[]>([]);
  const photoRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    let live = true;
    catalog.searchEvents(q, lib).then((r) => live && setResults(r));
    return () => {
      live = false;
    };
  }, [q, lib]);

  useEffect(() => {
    let live = true;
    catalog.searchArtists(artistQ, lib).then((r) => live && setArtistHits(r.filter((a) => !artistNames.includes(a.name))));
    return () => {
      live = false;
    };
  }, [artistQ, lib, artistNames]);

  const attendedEventIds = useMemo(() => new Map(lib.attendances.map((a) => [a.eventId, a])), [lib.attendances]);

  const pick = (c: CatalogEvent) => {
    const existing = attendedEventIds.get(c.event.id);
    if (existing) {
      router.push(`/diary/${existing.id}`);
      return;
    }
    setPicked(c);
    setManual(false);
    setSeen(new Set(c.event.type === "festival" ? [] : c.artists.map((a) => a.id)));
    if (c.event.startDate > todayISO()) setStatus("planned");
    setStage("details");
  };

  const startManual = () => {
    setPicked(null);
    setManual(true);
    setM((s) => ({ ...s, name: q }));
    setStage("details");
  };

  const placeHits = searchPlaces(m.city).filter((p) => p.city.toLowerCase() !== m.city.toLowerCase());
  const manualFuture = m.date && m.date > todayISO();
  const isFuture = picked ? picked.event.startDate > todayISO() : !!manualFuture;
  const effectiveStatus: AttendanceStatus = isFuture ? "planned" : status;
  const canSave = manual ? !!(m.name.trim() && m.date && m.city.trim()) : !!picked;

  const addArtist = (name: string) => {
    const n = name.trim();
    if (!n || artistNames.some((a) => a.toLowerCase() === n.toLowerCase())) return;
    setArtistNames((a) => [...a, n]);
    setArtistQ("");
  };

  const save = async () => {
    if (!canSave || saving) return;
    setSaving(true);
    try {
      const id = await logExperience({
        status: effectiveStatus,
        catalogEvent: picked ?? undefined,
        manual: manual ? { ...m, endDate: m.type === "festival" ? m.endDate : undefined, artistNames: artistQ.trim() ? [...artistNames, artistQ.trim()] : artistNames } : undefined,
        seenArtistIds: picked ? [...seen] : undefined,
        rating,
        body,
        favouriteSong: song,
        favouriteMoment: moment,
        friendIds,
        newFriendNames: newFriends,
        photos,
      });
      setDone(id);
      setTimeout(() => router.push(`/diary/${id}`), 1500);
    } catch (e) {
      toast((e as Error).message, "pink");
      setSaving(false);
    }
  };

  const onPhotos = async (files: FileList | null) => {
    if (!files) return;
    const urls = await Promise.all([...files].slice(0, 8).map((f) => fileToDataUrl(f)));
    setPhotos((p) => [...p, ...urls]);
  };

  const friendMatches = lib.friends.filter((f) => !friendIds.includes(f.id) && f.name.toLowerCase().includes(friendQ.toLowerCase())).slice(0, 4);
  const input = "h-12 w-full border border-ink-500 bg-ink-800 px-4 text-base outline-none transition placeholder:text-ink-400 focus:border-lime";

  return (
    <div className="mx-auto max-w-3xl px-4 pb-32 pt-6 sm:px-6 sm:pt-10">
      {/* Status toggle */}
      <div className="flex items-center justify-between">
        {stage === "details" ? (
          <button onClick={() => setStage("search")} className="inline-flex items-center gap-1 text-sm text-ink-300 hover:text-cream">
            <ArrowLeft size={16} /> Back
          </button>
        ) : (
          <Kicker>New entry</Kicker>
        )}
        <div className="flex rounded-full border border-ink-500 p-0.5 text-sm font-semibold">
          {(["attended", "planned"] as const).map((s) => (
            <button key={s} onClick={() => setStatus(s)} className={cn("rounded-full px-4 py-1.5 transition", status === s ? (s === "attended" ? "bg-lime text-ink" : "bg-lavender text-ink") : "text-cream/60")}>
              {s === "attended" ? "I went" : "I'm going"}
            </button>
          ))}
        </div>
      </div>

      <AnimatePresence mode="wait">
        {stage === "search" ? (
          <motion.div key="search" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -20 }}>
            <h1 className="mt-8 font-display text-huge font-extrabold uppercase">
              {status === "attended" ? (
                <>
                  Where were <span className="text-lime">you</span>?
                </>
              ) : (
                <>
                  What&apos;s <span className="text-lavender">next</span>?
                </>
              )}
            </h1>
            <label className="mt-8 flex h-16 items-center gap-3 border-b-2 border-cream/30 transition focus-within:border-lime">
              <Search className="text-ink-300" />
              <input autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder="Artist, festival, venue or city…" className="h-full w-full bg-transparent font-display text-2xl font-bold outline-none placeholder:text-ink-500 sm:text-3xl" />
              {q && (
                <button onClick={() => setQ("")} aria-label="Clear search">
                  <X className="text-ink-300" />
                </button>
              )}
            </label>

            {!q && (
              <div className="mt-6 flex flex-wrap gap-2">
                <span className="font-mono text-xs uppercase tracking-widest text-ink-300">Try</span>
                {["Fred again..", "Tomorrowland", "Sónar", "Gorge", "Ibiza", "Lollapalooza 2026"].map((s) => (
                  <Chip key={s} onClick={() => setQ(s)}>
                    {s}
                  </Chip>
                ))}
              </div>
            )}

            <div className="mt-6 space-y-2">
              {results.map((c, i) => {
                const already = attendedEventIds.get(c.event.id);
                return (
                  <motion.button key={c.event.id} initial={{ opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: i * 0.03 }} onClick={() => pick(c)} className="group flex w-full items-center gap-4 border border-ink-600 bg-ink-800 p-2 pr-4 text-left transition hover:border-lime">
                    <div className="h-16 w-16 shrink-0 overflow-hidden rounded-[2px]">
                      <Artwork seed={c.event.hue * 13 + 1} hue={c.event.hue} crowd={false} />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <span className="h-2 w-2 rounded-full" style={{ background: typeColor(c.event.type) }} />
                        <span className="font-mono text-[10px] uppercase tracking-widest text-ink-300">{EVENT_TYPE_LABEL[c.event.type]}</span>
                      </div>
                      <div className="truncate font-display text-lg font-extrabold">{c.event.name}</div>
                      <div className="truncate text-xs text-ink-300">
                        {fmtRange(c.event.startDate, c.event.endDate)} · {c.venue.name}, {c.venue.city} {flag(c.venue.countryCode)}
                      </div>
                    </div>
                    {already ? <span className="shrink-0 rounded-full bg-ink-600 px-2 py-1 font-mono text-[10px] uppercase text-lime">In diary</span> : <span className="shrink-0 text-ink-400 transition group-hover:translate-x-1 group-hover:text-lime">→</span>}
                  </motion.button>
                );
              })}
              {q.length >= 2 && !results.length && <p className="py-4 text-ink-300">Nothing in the catalogue for “{q}”, but you can add it yourself.</p>}
            </div>

            <button onClick={startManual} className="mt-6 w-full border-2 border-dashed border-ink-500 p-5 text-left transition hover:border-lime">
              <div className="font-display text-xl font-extrabold">Can&apos;t find it? Add it manually</div>
              <div className="text-sm text-ink-300">Basement shows, secret sets and house parties count too.</div>
            </button>
          </motion.div>
        ) : (
          <motion.div key="details" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -20 }} className="mt-6 space-y-10">
            {/* Event header / manual form */}
            {picked ? (
              <div className="relative overflow-hidden rounded-[4px]">
                <div className="absolute inset-0">
                  <Artwork seed={picked.event.hue * 13 + 1} hue={picked.event.hue} />
                </div>
                <div className="relative bg-gradient-to-t from-ink via-ink/60 to-transparent p-5 pt-24">
                  <span className="rounded-full px-2 py-0.5 font-mono text-[10px] font-bold uppercase tracking-widest text-ink" style={{ background: typeColor(picked.event.type) }}>
                    {EVENT_TYPE_LABEL[picked.event.type]}
                  </span>
                  <h2 className="mt-2 font-display text-4xl font-extrabold leading-none sm:text-5xl">{picked.event.name}</h2>
                  <div className="mt-2 font-mono text-xs uppercase tracking-widest text-cream/80">
                    {fmtRange(picked.event.startDate, picked.event.endDate)} · {picked.venue.name}, {picked.venue.city}
                  </div>
                </div>
                {isFuture && <p className="p-3 text-sm text-lavender">This one hasn&apos;t happened yet, so it&apos;ll go in your plans.</p>}
              </div>
            ) : (
              <div className="space-y-4">
                <h2 className="font-display text-4xl font-extrabold">Add it yourself</h2>
                <input className={input} placeholder="Event name *  e.g. Bonobo at Brixton" value={m.name} onChange={(e) => setM({ ...m, name: e.target.value })} />
                <div className="no-scrollbar flex gap-2 overflow-x-auto">
                  {(Object.keys(EVENT_TYPE_LABEL) as EventType[]).map((t) => (
                    <Chip key={t} active={m.type === t} onClick={() => setM({ ...m, type: t })}>
                      {EVENT_TYPE_LABEL[t]}
                    </Chip>
                  ))}
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <label className="block">
                    <span className="mb-1 block font-mono text-[10px] uppercase tracking-widest text-ink-300">{m.type === "festival" ? "First day *" : "Date *"}</span>
                    <input type="date" className={input} value={m.date} onChange={(e) => setM({ ...m, date: e.target.value })} />
                  </label>
                  {m.type === "festival" ? (
                    <label className="block">
                      <span className="mb-1 block font-mono text-[10px] uppercase tracking-widest text-ink-300">Last day</span>
                      <input type="date" className={input} value={m.endDate} min={m.date} onChange={(e) => setM({ ...m, endDate: e.target.value })} />
                    </label>
                  ) : (
                    <div />
                  )}
                </div>
                {isFuture && status === "attended" && <p className="text-sm text-lavender">That&apos;s in the future, so we&apos;ll save it as a plan.</p>}
                <div className="grid gap-3 sm:grid-cols-2">
                  <input className={input} placeholder="Venue" value={m.venueName} onChange={(e) => setM({ ...m, venueName: e.target.value })} />
                  <div className="relative">
                    <input className={input} placeholder="City *" value={m.city} onChange={(e) => setM({ ...m, city: e.target.value })} />
                    {m.city && placeHits.length > 0 && (
                      <div className="absolute inset-x-0 top-full z-10 border border-t-0 border-ink-500 bg-ink-800">
                        {placeHits.map((p) => (
                          <button key={p.city} onClick={() => setM({ ...m, city: p.city })} className="block w-full px-4 py-2 text-left text-sm hover:bg-ink-700">
                            {flag(p.countryCode)} {p.city}, {p.country}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
                {/* Artists */}
                <div>
                  <span className="mb-1 block font-mono text-[10px] uppercase tracking-widest text-ink-300">{m.type === "festival" ? "Artists you saw" : "Artists"}</span>
                  <div className="flex flex-wrap items-center gap-2 border border-ink-500 bg-ink-800 p-2 focus-within:border-lime">
                    {artistNames.map((a) => (
                      <span key={a} className="inline-flex items-center gap-1 rounded-full bg-lime px-3 py-1 text-sm font-semibold text-ink">
                        {a}
                        <button onClick={() => setArtistNames((x) => x.filter((n) => n !== a))} aria-label={`Remove ${a}`}>
                          <X size={13} />
                        </button>
                      </span>
                    ))}
                    <input
                      value={artistQ}
                      onChange={(e) => setArtistQ(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" || e.key === ",") {
                          e.preventDefault();
                          addArtist(artistQ);
                        }
                      }}
                      placeholder={artistNames.length ? "Add another…" : "Type a name, press enter"}
                      className="h-8 min-w-[140px] flex-1 bg-transparent px-2 text-sm outline-none"
                    />
                  </div>
                  {artistQ && (
                    <div className="mt-1 flex flex-wrap gap-1.5">
                      {artistHits.map((a) => (
                        <Chip key={a.id} onClick={() => addArtist(a.name)}>
                          {a.name}
                        </Chip>
                      ))}
                      <Chip onClick={() => addArtist(artistQ)} className="border-lime text-lime">
                        + “{artistQ}”
                      </Chip>
                    </div>
                  )}
                  {artistNames.some((n) => !lib.artists.some((a) => a.name.toLowerCase() === n.toLowerCase())) && (
                    <div className="mt-3">
                      <span className="mb-1 block font-mono text-[10px] uppercase tracking-widest text-ink-300">Genre for new artists</span>
                      <div className="no-scrollbar flex gap-1.5 overflow-x-auto">
                        {(Object.keys(GENRE_COLORS) as Genre[]).map((g) => (
                          <Chip key={g} active={m.genre === g} onClick={() => setM({ ...m, genre: g })}>
                            {g}
                          </Chip>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* Who did you see (catalogue events) */}
            {picked && picked.artists.length > 1 && effectiveStatus === "attended" && (
              <section>
                <div className="mb-4 flex items-end justify-between">
                  <div>
                    <h3 className="font-display text-2xl font-extrabold">Who did you catch?</h3>
                    <p className="text-sm text-ink-300">Only these sets count towards your artist stats. The {picked.event.type === "festival" ? "festival" : "night"} itself counts once.</p>
                  </div>
                  <button onClick={() => setSeen(seen.size === picked.artists.length ? new Set() : new Set(picked.artists.map((a) => a.id)))} className="shrink-0 font-mono text-xs uppercase tracking-widest text-lime">
                    {seen.size === picked.artists.length ? "None" : "All"}
                  </button>
                </div>
                <div className="flex flex-wrap gap-3">
                  {picked.artists.map((a) => {
                    const on = seen.has(a.id);
                    return (
                      <button
                        key={a.id}
                        onClick={() => {
                          const s = new Set(seen);
                          if (on) s.delete(a.id);
                          else s.add(a.id);
                          setSeen(s);
                        }}
                        aria-pressed={on}
                        className={cn("relative transition", !on && "opacity-40 grayscale")}
                      >
                        <ArtistOrb artist={a} size={84} />
                        <AnimatePresence>
                          {on && (
                            <motion.span initial={{ scale: 0 }} animate={{ scale: 1 }} exit={{ scale: 0 }} className="absolute right-0 top-0 flex h-6 w-6 items-center justify-center rounded-full bg-lime text-ink ring-2 ring-ink">
                              <Check size={14} strokeWidth={3} />
                            </motion.span>
                          )}
                        </AnimatePresence>
                      </button>
                    );
                  })}
                </div>
              </section>
            )}

            {/* Rating + memory */}
            {effectiveStatus === "attended" && (
              <section className="space-y-4">
                <h3 className="font-display text-2xl font-extrabold">How was it?</h3>
                <StarInput value={rating} onChange={setRating} />
                <textarea value={body} onChange={(e) => setBody(e.target.value)} rows={3} placeholder="One line you want to remember forever (optional)" className="w-full border border-ink-500 bg-ink-800 p-4 font-serif text-xl italic outline-none placeholder:text-ink-400 focus:border-lime" />
              </section>
            )}

            {/* More */}
            <section>
              <button onClick={() => setMore((x) => !x)} className="flex w-full items-center justify-between border-y border-ink-600 py-4 text-left">
                <span className="font-display text-lg font-extrabold">Friends, photos & details</span>
                <ChevronDown className={cn("transition", more && "rotate-180")} />
              </button>
              <AnimatePresence initial={false}>
                {more && (
                  <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden">
                    <div className="space-y-6 py-6">
                      {/* Friends */}
                      <div>
                        <span className="mb-2 block font-mono text-[10px] uppercase tracking-widest text-ink-300">Who came?</span>
                        <div className="flex flex-wrap gap-2">
                          {lib.friends.map((f) => {
                            const on = friendIds.includes(f.id);
                            return (
                              <button key={f.id} onClick={() => setFriendIds(on ? friendIds.filter((x) => x !== f.id) : [...friendIds, f.id])} className={cn("inline-flex items-center gap-2 rounded-full border py-1 pl-1 pr-3 text-sm transition", on ? "border-lime bg-lime/10" : "border-ink-500")}>
                                <Avatar name={f.name} hue={f.hue} size={24} /> {f.name.split(" ")[0]}
                                {on && <Check size={13} className="text-lime" />}
                              </button>
                            );
                          })}
                          {newFriends.map((n) => (
                            <span key={n} className="inline-flex items-center gap-2 rounded-full border border-lime bg-lime/10 py-1 pl-1 pr-3 text-sm">
                              <Avatar name={n} hue={120} size={24} /> {n}
                              <button onClick={() => setNewFriends((x) => x.filter((y) => y !== n))} aria-label={`Remove ${n}`}>
                                <X size={13} />
                              </button>
                            </span>
                          ))}
                        </div>
                        <form
                          className="mt-2 flex gap-2"
                          onSubmit={(e) => {
                            e.preventDefault();
                            const n = friendQ.trim();
                            if (!n) return;
                            const match = lib.friends.find((f) => f.name.toLowerCase() === n.toLowerCase());
                            if (match) setFriendIds((x) => [...new Set([...x, match.id])]);
                            else setNewFriends((x) => [...new Set([...x, n])]);
                            setFriendQ("");
                          }}
                        >
                          <input value={friendQ} onChange={(e) => setFriendQ(e.target.value)} placeholder="Add someone new" className="h-10 flex-1 border border-ink-500 bg-ink-800 px-3 text-sm outline-none focus:border-lime" list="friend-list" />
                          <datalist id="friend-list">
                            {friendMatches.map((f) => (
                              <option key={f.id} value={f.name} />
                            ))}
                          </datalist>
                          <Btn type="submit" variant="ghost" className="py-2">
                            Add
                          </Btn>
                        </form>
                      </div>

                      {effectiveStatus === "attended" && (
                        <div className="grid gap-3 sm:grid-cols-2">
                          <input className={input} placeholder="Favourite song" value={song} onChange={(e) => setSong(e.target.value)} />
                          <input className={input} placeholder="Favourite moment" value={moment} onChange={(e) => setMoment(e.target.value)} />
                        </div>
                      )}

                      {/* Photos */}
                      <div>
                        <span className="mb-2 block font-mono text-[10px] uppercase tracking-widest text-ink-300">Photos</span>
                        <div className="flex flex-wrap gap-2">
                          {photos.map((p, i) => (
                            <div key={i} className="relative h-20 w-20 overflow-hidden rounded-[2px]">
                              {/* eslint-disable-next-line @next/next/no-img-element */}
                              <img src={p} alt="" className="h-full w-full object-cover" />
                              <button onClick={() => setPhotos((x) => x.filter((_, j) => j !== i))} className="absolute right-1 top-1 rounded-full bg-ink/80 p-0.5" aria-label="Remove photo">
                                <X size={12} />
                              </button>
                            </div>
                          ))}
                          <button onClick={() => photoRef.current?.click()} className="flex h-20 w-20 items-center justify-center border border-dashed border-ink-500 text-ink-300 transition hover:border-lime hover:text-lime" aria-label="Add photos">
                            <ImagePlus />
                          </button>
                          <input ref={photoRef} type="file" accept="image/*" multiple hidden onChange={(e) => onPhotos(e.target.files)} />
                        </div>
                      </div>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </section>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Sticky save bar */}
      {stage === "details" && (
        <div className="fixed inset-x-0 bottom-16 z-30 border-t border-ink-600 bg-ink/90 px-4 py-3 backdrop-blur-xl md:bottom-0">
          <div className="mx-auto flex max-w-3xl items-center justify-between gap-3">
            <span className="hidden text-sm text-ink-300 sm:block">{canSave ? "Looking good." : manual ? "Name, date and city, that's all we need." : ""}</span>
            <Btn onClick={save} disabled={!canSave || saving} variant={effectiveStatus === "attended" ? "lime" : "lavender"} className="w-full sm:w-auto">
              {saving ? "Saving…" : effectiveStatus === "attended" ? "Save to diary" : "Add to plans"}
            </Btn>
          </div>
        </div>
      )}

      {/* Success stamp */}
      <AnimatePresence>
        {done && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="fixed inset-0 z-[90] flex items-center justify-center bg-ink/95">
            <motion.div initial={{ scale: 2.4, rotate: -30, opacity: 0 }} animate={{ scale: 1, rotate: -8, opacity: 1 }} transition={{ type: "spring", bounce: 0.5, duration: 0.7 }} className="rounded-[6px] border-[6px] border-lime px-8 py-6 text-center">
              <div className="font-display text-6xl font-extrabold uppercase text-lime sm:text-8xl">{effectiveStatus === "attended" ? "Admitted" : "See you there"}</div>
              <div className="mt-2 font-mono text-xs uppercase tracking-[0.3em] text-cream/70">{effectiveStatus === "attended" ? "Added to your diary" : "Countdown started"}</div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
