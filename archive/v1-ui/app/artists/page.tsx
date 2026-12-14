"use client";

import { AnimatePresence, motion } from "framer-motion";
import { Plus, Search, Trash2 } from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useEffect, useMemo, useState } from "react";
import { Artwork } from "@/components/Artwork";
import { Btn, Chip, Empty, Kicker, Sticker } from "@/components/ui";
import { catalog } from "@/lib/providers/catalog";
import { getCollection, getPlanned, type CollectedArtist } from "@/lib/selectors";
import { GENRE_COLORS } from "@/lib/stats";
import { useStore } from "@/lib/store";
import type { Artist, Genre } from "@/lib/types";
import { cn, fmtDate, rarity } from "@/lib/util";

type Sort = "most" | "recent" | "first" | "az";

export default function ArtistsPage() {
  return (
    <Suspense>
      <Artists />
    </Suspense>
  );
}

function Artists() {
  const { lib } = useStore();
  const params = useSearchParams();
  const collection = useMemo(() => getCollection(lib), [lib]);
  const [tab, setTab] = useState<"seen" | "bucket">(params.get("tab") === "bucket" ? "bucket" : "seen");
  const [sort, setSort] = useState<Sort>("most");
  const [genre, setGenre] = useState<Genre | null>(null);
  const [q, setQ] = useState("");

  const genres = [...new Set(collection.map((c) => c.artist.genre))].sort();
  const list = collection
    .filter((c) => (!genre || c.artist.genre === genre) && (!q || c.artist.name.toLowerCase().includes(q.toLowerCase())))
    .sort((a, b) => {
      if (sort === "az") return a.artist.name.localeCompare(b.artist.name);
      if (sort === "recent") return b.last.event.startDate.localeCompare(a.last.event.startDate);
      if (sort === "first") return a.first.event.startDate.localeCompare(b.first.event.startDate);
      return b.count - a.count || b.last.event.startDate.localeCompare(a.last.event.startDate);
    });
  const repeat = collection.filter((c) => c.count > 1).length;

  return (
    <div className="mx-auto max-w-6xl px-4 pb-20 pt-8 sm:px-6 sm:pt-12">
      <Kicker>
        {collection.length} artists · {repeat} seen more than once · {lib.bucketList.length} on the bucket list
      </Kicker>
      <h1 className="mt-2 font-display text-giant font-extrabold uppercase">
        The <span className="font-serif font-normal normal-case italic text-pink">collection</span>
      </h1>

      <div className="mt-8 flex border-b border-ink-600">
        {(["seen", "bucket"] as const).map((t) => (
          <button key={t} onClick={() => setTab(t)} className={cn("relative pb-3 pr-6 font-display text-lg font-extrabold uppercase transition", tab === t ? "text-cream" : "text-ink-400 hover:text-cream/70")}>
            {t === "seen" ? "Seen live" : "Bucket list"}
            <span className="ml-1.5 font-mono text-xs text-ink-300">{t === "seen" ? collection.length : lib.bucketList.length}</span>
            {tab === t && <motion.span layoutId="arttab" className="absolute bottom-0 left-0 right-6 h-[3px] bg-pink" />}
          </button>
        ))}
      </div>

      {tab === "seen" ? (
        <>
          <div className="mt-5 flex flex-wrap items-center gap-2">
            <label className="flex h-10 min-w-[180px] flex-1 items-center border border-ink-500 bg-ink-800 focus-within:border-lime sm:max-w-xs">
              <Search size={15} className="ml-3 text-ink-300" />
              <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Find an artist" className="h-full w-full bg-transparent px-2 text-sm outline-none" />
            </label>
            <div className="flex gap-1 rounded-full border border-ink-500 p-0.5 text-xs font-semibold">
              {(
                [
                  ["most", "Most seen"],
                  ["recent", "Recent"],
                  ["first", "First seen"],
                  ["az", "A–Z"],
                ] as const
              ).map(([k, l]) => (
                <button key={k} onClick={() => setSort(k)} className={cn("rounded-full px-3 py-1.5 transition", sort === k ? "bg-cream text-ink" : "text-cream/60 hover:text-cream")}>
                  {l}
                </button>
              ))}
            </div>
          </div>
          <div className="no-scrollbar -mx-4 mt-3 flex gap-2 overflow-x-auto px-4 sm:mx-0 sm:px-0">
            <Chip active={!genre} onClick={() => setGenre(null)}>
              All
            </Chip>
            {genres.map((g) => (
              <Chip key={g} active={genre === g} onClick={() => setGenre(genre === g ? null : g)}>
                <span className="mr-1.5 inline-block h-2 w-2 rounded-full" style={{ background: GENRE_COLORS[g] }} />
                {g}
              </Chip>
            ))}
          </div>

          {list.length ? (
            <motion.div layout className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
              <AnimatePresence>
                {list.map((c, i) => (
                  <ArtistCard key={c.artist.id} c={c} i={i} />
                ))}
              </AnimatePresence>
            </motion.div>
          ) : (
            <div className="mt-8">
              <Empty title="No artists here yet." body={collection.length ? "Nobody matches that filter." : "Log a night and the artists you saw will appear here."} action={<Btn href="/log">Log a night</Btn>} />
            </div>
          )}
        </>
      ) : (
        <BucketList />
      )}
    </div>
  );
}

function ArtistCard({ c, i }: { c: CollectedArtist; i: number }) {
  const r = rarity(c.count);
  return (
    <motion.div layout initial={{ opacity: 0, scale: 0.92 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.9 }} transition={{ duration: 0.35, delay: Math.min(i, 12) * 0.02 }}>
      <Link href={`/artists/${c.artist.id}`} className={cn("group block rounded-[6px] bg-gradient-to-br p-[2px] transition duration-300 hover:-translate-y-1 hover:rotate-[-1deg]", r.cls)}>
        <div className="relative aspect-[3/4] overflow-hidden rounded-[5px] bg-ink-800">
          <Artwork seed={c.artist.hue * 7 + 3} hue={c.artist.hue} src={c.artist.imageUrl} alt={c.artist.name} className="transition duration-700 group-hover:scale-105" />
          <div className="absolute inset-0 bg-gradient-to-t from-ink via-ink/30 to-transparent" />
          <div className="absolute left-2.5 top-2.5 font-mono text-[9px] uppercase tracking-[0.2em] text-cream/80">{r.label}</div>
          <div className="absolute right-2 top-2 font-display text-4xl font-extrabold leading-none text-lime [text-shadow:0_2px_20px_rgba(0,0,0,.6)] sm:text-5xl">×{c.count}</div>
          <div className="absolute inset-x-0 bottom-0 p-3">
            <div className="font-display text-xl font-extrabold leading-[0.95] sm:text-2xl">{c.artist.name}</div>
            <div className="mt-1 flex items-center gap-1.5 text-[11px] text-cream/70">
              <span className="h-1.5 w-1.5 rounded-full" style={{ background: GENRE_COLORS[c.artist.genre] }} />
              {c.artist.genre}
            </div>
            <div className="mt-2 grid grid-cols-2 gap-1 border-t border-cream/15 pt-2 font-mono text-[9px] uppercase leading-tight tracking-wider text-cream/70">
              <span>
                First
                <br />
                <span className="text-cream">{fmtDate(c.first.event.startDate)}</span>
              </span>
              <span>
                Latest
                <br />
                <span className="text-cream">{fmtDate(c.last.event.startDate)}</span>
              </span>
            </div>
          </div>
        </div>
      </Link>
    </motion.div>
  );
}

function BucketList() {
  const { lib, toggleBucket, addBucketArtist, updateBucket, toast } = useStore();
  const [q, setQ] = useState("");
  const [hits, setHits] = useState<Artist[]>([]);
  const planned = getPlanned(lib);
  const artist = (id: string) => lib.artists.find((a) => a.id === id);
  const seenIds = useMemo(() => new Set(getCollection(lib).map((c) => c.artist.id)), [lib]);

  useEffect(() => {
    let live = true;
    catalog.searchArtists(q, lib).then((r) => live && setHits(r.filter((a) => !lib.bucketList.some((b) => b.artistId === a.id))));
    return () => {
      live = false;
    };
  }, [q, lib]);

  const add = (name: string) => {
    if (!name.trim()) return;
    addBucketArtist(name);
    toast(`${name.trim()} added to your bucket list`);
    setQ("");
  };

  const items = [...lib.bucketList].sort((a, b) => a.priority - b.priority);

  return (
    <div className="mt-6">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          add(q);
        }}
        className="relative"
      >
        <div className="flex h-14 items-center gap-2 border-b-2 border-cream/30 focus-within:border-pink">
          <Plus className="text-ink-300" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Who do you need to see before you die?" className="h-full w-full bg-transparent font-display text-xl font-bold outline-none placeholder:text-ink-500" />
        </div>
        {q && (
          <div className="absolute inset-x-0 top-full z-10 border border-ink-500 bg-ink-800">
            {hits.map((a) => (
              <button type="button" key={a.id} onClick={() => add(a.name)} className="flex w-full items-center justify-between px-4 py-2.5 text-left hover:bg-ink-700">
                <span className="font-semibold">{a.name}</span>
                {seenIds.has(a.id) && <span className="font-mono text-[10px] uppercase text-lime">Seen already. Again?</span>}
              </button>
            ))}
            <button type="submit" className="w-full px-4 py-2.5 text-left text-pink hover:bg-ink-700">
              + Add “{q}”
            </button>
          </div>
        )}
      </form>

      <div className="mt-8">
        {items.length === 0 && <Empty title="Dream bigger." body="Add the artists you'd cross an ocean for. When you log a night with them, they come off the list." />}
        {items.map((b, i) => {
          const a = artist(b.artistId);
          if (!a) return null;
          const plan = planned.find((p) => p.lineup.some((x) => x.id === a.id));
          return (
            <motion.div key={b.id} initial={{ opacity: 0, x: -20 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: i * 0.04 }} className="group flex items-center gap-3 border-b border-ink-600 py-5 sm:gap-4">
              <span className="hidden w-10 shrink-0 font-display text-3xl font-extrabold text-ink-400 sm:block">{String(i + 1).padStart(2, "0")}</span>
              <div className="h-14 w-14 shrink-0 overflow-hidden rounded-full sm:h-16 sm:w-16">
                <Artwork seed={a.hue * 7 + 3} hue={a.hue} variant="halo" crowd={false} />
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-display text-2xl font-extrabold leading-none sm:text-4xl">{a.name}</span>
                  {plan && (
                    <Link href={`/diary/${plan.attendance.id}`}>
                      <Sticker color="lime" rotate={-3}>
                        Tickets booked!
                      </Sticker>
                    </Link>
                  )}
                </div>
                <input
                  defaultValue={b.note}
                  onBlur={(e) => e.target.value !== (b.note ?? "") && updateBucket(b.id, { note: e.target.value || undefined })}
                  placeholder="Add a note: where, when, why…"
                  className="mt-1 w-full bg-transparent font-serif text-lg italic text-cream/70 outline-none placeholder:text-ink-500 focus:text-cream"
                />
              </div>
              <div className="flex shrink-0 flex-col items-end gap-2 sm:flex-row sm:items-center">
                <div className="flex gap-1" title="Priority: tap to set">
                  {[1, 2, 3].map((p) => (
                    <button key={p} onClick={() => updateBucket(b.id, { priority: (4 - p) as 1 | 2 | 3 })} aria-label={`Set priority ${4 - p}`} className={cn("h-3 w-3 rounded-full transition", p <= 4 - b.priority ? "bg-pink" : "bg-ink-500")} />
                  ))}
                </div>
                <Link href={`/log?q=${encodeURIComponent(a.name)}`} className="rounded-full border border-ink-500 px-3 py-1.5 font-mono text-[10px] uppercase tracking-widest transition hover:border-lime hover:text-lime">
                  Seen them!
                </Link>
                <button onClick={() => toggleBucket(a.id)} aria-label={`Remove ${a.name}`} className="rounded-full p-2 text-ink-400 transition hover:text-pink">
                  <Trash2 size={15} />
                </button>
              </div>
            </motion.div>
          );
        })}
      </div>
    </div>
  );
}
