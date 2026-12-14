"use client";

import { motion } from "framer-motion";
import { ArrowLeft, Heart, Plus } from "lucide-react";
import { useParams, useRouter } from "next/navigation";
import { useMemo } from "react";
import { Artwork } from "@/components/Artwork";
import { TicketCard } from "@/components/Ticket";
import { AnimatedNumber, Btn, Empty, Kicker, Sticker } from "@/components/ui";
import { indexLibrary, getCollection, getPlanned } from "@/lib/selectors";
import { fmtRating, GENRE_COLORS } from "@/lib/stats";
import { useStore } from "@/lib/store";
import { daysUntil, fmtDate, rarity } from "@/lib/util";

export default function ArtistPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const { lib, ready, toggleBucket } = useStore();
  const artist = indexLibrary(lib).artist.get(id);
  const collection = useMemo(() => getCollection(lib), [lib]);
  const rank = collection.findIndex((c) => c.artist.id === id);
  const c = rank >= 0 ? collection[rank] : undefined;
  const onBucket = lib.bucketList.some((b) => b.artistId === id);
  const upcoming = getPlanned(lib).filter((p) => p.lineup.some((a) => a.id === id));

  if (!artist)
    return <div className="mx-auto max-w-3xl px-4 py-16 sm:px-6">{ready ? <Empty title="Unknown artist." body="We couldn't find that artist in your library." action={<Btn href="/artists">Back to the collection</Btn>} /> : <Kicker>Loading…</Kicker>}</div>;

  const r = c ? rarity(c.count) : null;
  const companions = c ? [...new Set(c.entries.flatMap((e) => e.friends.map((f) => f.name.split(" ")[0])))] : [];
  const cities = c ? [...new Set(c.entries.map((e) => e.venue.city))] : [];

  return (
    <div className="pb-20">
      <section className="relative overflow-hidden">
        <div className="absolute inset-0">
          <Artwork seed={artist.hue * 7 + 3} hue={artist.hue} src={artist.imageUrl} alt={artist.name} />
          <div className="absolute inset-0 bg-gradient-to-t from-ink via-ink/50 to-ink/20" />
        </div>
        <div className="relative mx-auto max-w-6xl px-4 pb-10 pt-4 sm:px-6">
          <button onClick={() => router.back()} className="inline-flex items-center gap-1 rounded-full bg-ink/60 px-3 py-2 text-sm backdrop-blur transition hover:bg-ink">
            <ArrowLeft size={16} /> Back
          </button>
          <div className="pt-[22vh]">
            <div className="flex flex-wrap items-center gap-2">
              {r && <Sticker color={c!.count >= 4 ? "lime" : c!.count >= 2 ? "lavender" : "cream"}>{r.label}</Sticker>}
              {rank >= 0 && <Sticker color="pink" rotate={3}>#{rank + 1} most seen</Sticker>}
              <span className="inline-flex items-center gap-1.5 rounded-full bg-ink/60 px-3 py-1 text-xs backdrop-blur">
                <span className="h-2 w-2 rounded-full" style={{ background: GENRE_COLORS[artist.genre] }} /> {artist.genre}
                {artist.origin && <span className="text-cream/60">· {artist.origin}</span>}
              </span>
            </div>
            <motion.h1 initial={{ opacity: 0, y: 40 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.9, ease: [0.16, 1, 0.3, 1] }} className="mt-4 font-display text-giant font-extrabold uppercase text-balance">
              {artist.name}
            </motion.h1>
          </div>
        </div>
      </section>

      <div className="mx-auto max-w-6xl space-y-14 px-4 pt-8 sm:px-6">
        {c ? (
          <>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 sm:gap-3">
              <div className="col-span-2 rounded-[4px] bg-lime p-5 text-ink sm:col-span-1">
                <Kicker className="text-ink/60">Times seen</Kicker>
                <AnimatedNumber value={c.count} className="mt-2 block font-display text-8xl font-extrabold leading-none tracking-tighter" />
              </div>
              <div className="rounded-[4px] bg-ink-700 p-5">
                <Kicker>First time</Kicker>
                <div className="mt-3 font-display text-2xl font-extrabold leading-tight">{fmtDate(c.first.event.startDate)}</div>
                <div className="mt-1 text-sm text-ink-300">{c.first.event.name}</div>
              </div>
              <div className="rounded-[4px] bg-ink-700 p-5">
                <Kicker>Most recent</Kicker>
                <div className="mt-3 font-display text-2xl font-extrabold leading-tight">{fmtDate(c.last.event.startDate)}</div>
                <div className="mt-1 text-sm text-ink-300">{c.last.event.name}</div>
              </div>
              <div className="col-span-2 rounded-[4px] bg-lavender p-5 text-ink sm:col-span-1">
                <Kicker className="text-ink/60">Avg rating</Kicker>
                <div className="mt-2 font-display text-7xl font-extrabold leading-none tracking-tighter">{fmtRating(c.avgRating)}</div>
              </div>
            </div>

            <p className="max-w-3xl font-serif text-2xl italic leading-snug text-cream/85 sm:text-3xl">
              You&apos;ve seen {artist.name} {c.count === 1 ? "once" : `${c.count} times`}, across {cities.length === 1 ? cities[0] : `${cities.length} cities (${cities.join(", ")})`}
              {companions.length ? `, with ${companions.slice(0, 3).join(", ")}${companions.length > 3 ? " and more" : ""} by your side` : ", flying solo"}.
            </p>

            <section>
              <Kicker className="mb-4">Every time</Kicker>
              <div className="grid gap-3 lg:grid-cols-2">
                {c.entries.map((e, i) => (
                  <TicketCard key={e.attendance.id} entry={e} index={i} />
                ))}
              </div>
            </section>
          </>
        ) : (
          <div className="rounded-[4px] border border-dashed border-ink-500 p-8">
            <div className="font-display text-4xl font-extrabold">Not seen live. Yet.</div>
            <p className="mt-2 text-ink-300">{onBucket ? "They're on your bucket list. Manifesting." : "Add them to your bucket list so you don't miss the next tour."}</p>
          </div>
        )}

        {upcoming.length > 0 && (
          <section>
            <Kicker className="mb-3">Coming up</Kicker>
            {upcoming.map((u) => (
              <div key={u.attendance.id} className="flex items-center justify-between border-b border-ink-600 py-3">
                <span className="font-display text-xl font-extrabold">{u.event.name}</span>
                <Sticker color="lavender">In {daysUntil(u.event.startDate)} days</Sticker>
              </div>
            ))}
          </section>
        )}

        <div className="flex flex-wrap gap-2">
          <Btn href={`/log?q=${encodeURIComponent(artist.name)}`}>
            <Plus size={16} /> Log a {c ? "new" : "first"} time
          </Btn>
          <Btn variant={onBucket ? "pink" : "ghost"} onClick={() => toggleBucket(artist.id)}>
            <Heart size={15} className={onBucket ? "fill-ink" : ""} /> {onBucket ? "On your bucket list" : "Add to bucket list"}
          </Btn>
        </div>
      </div>
    </div>
  );
}
