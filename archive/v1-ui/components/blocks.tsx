"use client";

import { motion } from "framer-motion";
import Link from "next/link";
import type { CollectedArtist } from "@/lib/selectors";
import { GENRE_COLORS, type Personality, type Stats } from "@/lib/stats";
import type { Artist } from "@/lib/types";
import { cn } from "@/lib/util";
import { Artwork } from "./Artwork";
import { AnimatedNumber, EstBadge, Kicker } from "./ui";

export function PersonalityCard({ p, compact }: { p: Personality; compact?: boolean }) {
  return (
    <div className="relative overflow-hidden rounded-[4px] p-6 text-ink sm:p-10" style={{ background: `linear-gradient(135deg, ${p.colors[0]}, ${p.colors[1]})` }}>
      <div className="pointer-events-none absolute -right-16 -top-16 h-64 w-64 animate-spinslow rounded-full border-[18px] border-dashed border-ink/10" />
      <div className="pointer-events-none absolute -bottom-24 -left-10 h-56 w-56 rounded-full bg-white/20 blur-3xl" />
      <Kicker className="relative text-ink/70">Your live music personality</Kicker>
      <motion.h3
        initial={{ opacity: 0, y: 20 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true }}
        transition={{ duration: 0.8, ease: [0.16, 1, 0.3, 1] }}
        className={cn("relative mt-3 font-display font-extrabold leading-[0.85] tracking-tighter", compact ? "text-5xl" : "text-[clamp(3rem,10vw,7rem)]")}
      >
        {p.name}
      </motion.h3>
      <p className="relative mt-4 max-w-lg font-serif text-xl italic leading-snug sm:text-2xl">{p.tagline}</p>
      {!compact && <p className="relative mt-3 max-w-xl text-sm font-medium text-ink/75">{p.description}</p>}
      <div className="relative mt-6 grid max-w-xl grid-cols-5 gap-2 sm:gap-3">
        {p.traits.map((t, i) => (
          <div key={t.label}>
            <div className="relative h-24 overflow-hidden rounded-[3px] bg-ink/15 sm:h-28">
              <motion.div
                initial={{ height: 0 }}
                whileInView={{ height: `${Math.max(6, Math.round(t.value * 100))}%` }}
                viewport={{ once: true }}
                transition={{ duration: 1, delay: 0.2 + i * 0.08, ease: [0.16, 1, 0.3, 1] }}
                className="absolute inset-x-0 bottom-0 bg-ink"
              />
            </div>
            <div className="mt-1.5 font-mono text-[9px] uppercase leading-tight tracking-wider sm:text-[10px]">{t.label}</div>
          </div>
        ))}
      </div>
    </div>
  );
}

/** The bento of lifetime numbers. Every value is calculated; estimates are labelled. */
export function StatBento({ s }: { s: Stats }) {
  return (
    <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 sm:gap-3">
      <div className="col-span-2 row-span-2 flex flex-col justify-between overflow-hidden rounded-[4px] bg-lime p-5 text-ink sm:p-7">
        <Kicker className="text-ink/60">Nights of live music</Kicker>
        <div>
          <AnimatedNumber value={s.totalEvents} className="block font-display text-[clamp(6rem,24vw,13rem)] font-extrabold leading-[0.8] tracking-tighter" />
          <div className="mt-2 font-serif text-xl italic">and every one of them mattered.</div>
        </div>
      </div>
      <Tile label="Artists seen live" value={s.uniqueArtists} className="bg-lavender text-ink" />
      <Tile label="Festivals" value={s.festivals} className="bg-pink text-ink" />
      <Tile label="Cities" value={s.cities.length} className="bg-ink-700 text-cream" />
      <Tile label="Countries" value={s.countries.length} className="bg-cobalt text-cream" />
      <Tile label="Sets seen" value={s.setsSeen} className="bg-ink-700 text-cream" small />
      <Tile label="Hours of music" value={s.est.hoursOfMusic} className="bg-ink-700 text-cream" small est />
      <Tile label="Km travelled" value={s.est.kmTravelled} className="col-span-2 bg-cream text-ink" small est />
    </div>
  );
}

function Tile({ label, value, className, small, est }: { label: string; value: number; className?: string; small?: boolean; est?: boolean }) {
  return (
    <div className={cn("flex min-h-[8.5rem] flex-col justify-between overflow-hidden rounded-[4px] p-4 sm:min-h-[10rem] sm:p-5", className)}>
      <div className="flex items-center justify-between gap-2">
        <Kicker className="text-current opacity-70">{label}</Kicker>
        {est && <EstBadge />}
      </div>
      <AnimatedNumber value={value} format={(n) => (n >= 10000 ? `${Math.round(n / 1000)}k` : Math.round(n).toLocaleString())} className={cn("font-display font-extrabold leading-[0.8] tracking-tighter", small ? "text-5xl sm:text-6xl" : "text-6xl sm:text-7xl")} />
    </div>
  );
}

export function GenreStripe({ genres, big }: { genres: Stats["genres"]; big?: boolean }) {
  return (
    <div>
      <div className={cn("flex w-full overflow-hidden rounded-[3px]", big ? "h-20 sm:h-28" : "h-12")}>
        {genres.map((g, i) => (
          <motion.div
            key={g.genre}
            initial={{ flexGrow: 0.0001 }}
            whileInView={{ flexGrow: g.share }}
            viewport={{ once: true }}
            transition={{ duration: 1.1, delay: i * 0.05, ease: [0.16, 1, 0.3, 1] }}
            style={{ background: GENRE_COLORS[g.genre], flexBasis: 0 }}
            className="h-full border-r-2 border-ink last:border-r-0"
            title={`${g.genre}: ${Math.round(g.share * 100)}%`}
          />
        ))}
      </div>
      <div className="mt-4 grid grid-cols-2 gap-x-6 gap-y-3 sm:grid-cols-3">
        {genres.map((g) => (
          <div key={g.genre} className="flex items-baseline gap-2">
            <span className="h-3 w-3 shrink-0 translate-y-[1px] rounded-full" style={{ background: GENRE_COLORS[g.genre] }} />
            <span className="truncate font-semibold">{g.genre}</span>
            <span className="ml-auto font-mono text-sm text-ink-300">{Math.round(g.share * 100)}%</span>
          </div>
        ))}
      </div>
    </div>
  );
}

export function ArtistOrb({ artist, count, size = 96, href }: { artist: Artist; count?: number; size?: number; href?: string }) {
  const body = (
    <div className="group flex flex-col items-center gap-2 text-center" style={{ width: size + 8 }}>
      <div className="relative" style={{ width: size, height: size }}>
        <div className="h-full w-full overflow-hidden rounded-full ring-2 ring-ink-600 transition duration-300 group-hover:ring-lime">
          <Artwork seed={artist.hue * 7 + 3} hue={artist.hue} variant="halo" crowd={false} src={artist.imageUrl} alt={artist.name} />
        </div>
        <span className="absolute inset-0 flex items-center justify-center p-2 font-display text-sm font-extrabold leading-none text-cream [text-shadow:0_2px_12px_rgba(0,0,0,.9)]" style={{ fontSize: Math.max(11, size / 7.5) }}>
          {artist.name}
        </span>
        {count != null && count > 1 && <span className="absolute -right-1 -top-1 flex h-7 min-w-7 items-center justify-center rounded-full bg-lime px-1.5 font-display text-xs font-extrabold text-ink ring-2 ring-ink">×{count}</span>}
      </div>
    </div>
  );
  return href ? (
    <Link href={href} aria-label={artist.name}>
      {body}
    </Link>
  ) : (
    body
  );
}

export function ArtistRail({ items }: { items: CollectedArtist[] }) {
  return (
    <div className="no-scrollbar -mx-4 flex gap-3 overflow-x-auto px-4 pb-2 sm:-mx-6 sm:px-6">
      {items.map((c) => (
        <ArtistOrb key={c.artist.id} artist={c.artist} count={c.count} href={`/artists/${c.artist.id}`} size={104} />
      ))}
    </div>
  );
}
