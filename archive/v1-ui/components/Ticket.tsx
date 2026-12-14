"use client";

import { motion } from "framer-motion";
import { Camera, MapPin } from "lucide-react";
import Link from "next/link";
import { memo } from "react";
import { flag } from "@/lib/geo";
import { EVENT_TYPE_LABEL, type Entry } from "@/lib/types";
import { cn, fmtRange, parseDate, rng } from "@/lib/util";
import { Artwork } from "./Artwork";
import { FriendStack, Stars, Sticker } from "./ui";

const TYPE_COLOR: Record<string, string> = {
  concert: "#FF4FA3",
  festival: "#D4FF3A",
  dj_set: "#B9A6FF",
  rave: "#2E5BFF",
  gig: "#FF7A2F",
};

export function typeColor(t: string) {
  return TYPE_COLOR[t] ?? "#D4FF3A";
}

export function Barcode({ code, className }: { code: string; className?: string }) {
  const r = rng([...code].reduce((s, c) => s * 31 + c.charCodeAt(0), 7));
  const bars = Array.from({ length: 34 }, () => 1 + Math.floor(r() * 3));
  return (
    <div className={cn("flex h-9 items-stretch gap-[2px]", className)} aria-hidden>
      {bars.map((w, i) => (
        <span key={i} className="bg-current" style={{ width: w, opacity: i % 7 === 3 ? 0.4 : 1 }} />
      ))}
    </div>
  );
}

function cover(entry: Entry) {
  return entry.event.imageUrl ?? entry.photos.find((p) => p.url)?.url;
}

/** The main diary card: a digital ticket. */
export const TicketCard = memo(function TicketCard({ entry, index = 0 }: { entry: Entry; index?: number }) {
  const { event, venue, review, artists, friends, attendance } = entry;
  const color = typeColor(event.type);
  const d = parseDate(event.startDate);
  const planned = attendance.status === "planned";
  return (
    <motion.div className="min-w-0" initial={{ opacity: 0, y: 18 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, margin: "-30px" }} transition={{ duration: 0.5, delay: Math.min(index, 6) * 0.04 }}>
      <Link href={`/diary/${attendance.id}`} className="group relative block focus:outline-none" aria-label={`${event.name}, ${fmtRange(event.startDate, event.endDate)}`}>
        <div className="relative flex overflow-hidden rounded-[6px] bg-cream text-ink transition duration-300 group-hover:-translate-y-1 group-hover:rotate-[-0.4deg] group-focus-visible:ring-4 group-focus-visible:ring-lime">
          {/* Art strip */}
          <div className="relative w-[34%] min-w-[110px] shrink-0 overflow-hidden sm:w-[30%]">
            <Artwork seed={event.hue * 13 + 1} hue={event.hue} src={cover(entry)} alt={event.name} className="transition-transform duration-700 group-hover:scale-105" />
            <div className="absolute left-2 top-2 font-display text-[44px] font-extrabold leading-none text-cream mix-blend-difference sm:text-6xl">{String(d.getDate()).padStart(2, "0")}</div>
            <div className="absolute bottom-2 left-2 font-mono text-[10px] uppercase tracking-widest text-cream/90">
              {d.toLocaleString("en", { month: "short" })} {d.getFullYear()}
            </div>
          </div>

          {/* Body */}
          <div className="relative flex min-w-0 flex-1 flex-col gap-2 p-3.5 sm:p-5">
            <div className="flex items-center gap-2">
              <span className="rounded-full px-2 py-0.5 font-mono text-[10px] font-bold uppercase tracking-widest text-ink" style={{ background: color }}>
                {EVENT_TYPE_LABEL[event.type]}
              </span>
              {planned && <span className="rounded-full bg-ink px-2 py-0.5 font-mono text-[10px] font-bold uppercase tracking-widest text-lime">Upcoming</span>}
            </div>
            <h3 className="font-display text-[22px] font-extrabold leading-[0.95] tracking-tight sm:text-3xl">{event.name}</h3>
            {event.tour && <div className="-mt-1 font-serif text-base italic text-ink/70">{event.tour}</div>}
            {artists.length > 1 && (
              <p className="line-clamp-2 text-xs font-semibold text-ink/70">
                {artists.map((a) => a.name).join(" · ")}
              </p>
            )}
            {review?.rating ? <Stars value={review.rating} size={12} className="text-ink sm:hidden" /> : null}
            <div className="mt-auto flex flex-wrap items-center gap-x-3 gap-y-1 pt-1 text-xs text-ink/70">
              <span className="inline-flex min-w-0 items-center gap-1">
                <MapPin size={12} className="shrink-0" />
                <span className="truncate">
                  {venue.name}, {venue.city} {flag(venue.countryCode)}
                </span>
              </span>
            </div>
          </div>

          {/* Perforation */}
          <div className="relative hidden w-0 border-l-2 border-dashed border-ink/20 sm:block">
            <span className="absolute -left-[9px] -top-2 h-4 w-4 rounded-full bg-ink" />
            <span className="absolute -bottom-2 -left-[9px] h-4 w-4 rounded-full bg-ink" />
          </div>

          {/* Stub */}
          <div className="hidden w-40 shrink-0 flex-col justify-between p-4 sm:flex">
            <div className="space-y-2">
              {review?.rating ? <Stars value={review.rating} size={14} className="text-ink" /> : <span className="font-mono text-[10px] uppercase text-ink/50">{planned ? fmtRange(event.startDate, event.endDate) : "Not rated"}</span>}
              {friends.length > 0 && <FriendStack friends={friends} size={22} max={3} />}
              {entry.photos.length > 0 && (
                <span className="flex items-center gap-1 font-mono text-[10px] uppercase text-ink/60">
                  <Camera size={11} /> {entry.photos.length}
                </span>
              )}
            </div>
            <div>
              <Barcode code={attendance.ticket?.ticketNo ?? attendance.id} className="text-ink" />
              <div className="mt-1 font-mono text-[9px] tracking-widest text-ink/60">{attendance.ticket?.ticketNo}</div>
            </div>
          </div>

        </div>
      </Link>
    </motion.div>
  );
});

/** Tall editorial card, used for the top four favourites. */
export function PosterCard({ entry, rank, className }: { entry: Entry; rank?: number; className?: string }) {
  const { event, venue, review } = entry;
  const color = typeColor(event.type);
  return (
    <Link href={`/diary/${entry.attendance.id}`} className={cn("group relative block aspect-[3/4] overflow-hidden rounded-[4px] bg-ink-800", className)}>
      <Artwork seed={event.hue * 13 + 1} hue={event.hue} src={cover(entry)} alt={event.name} className="transition-transform duration-700 group-hover:scale-[1.06]" />
      <div className="absolute inset-0 bg-gradient-to-t from-ink via-ink/20 to-transparent" />
      {rank != null && <div className="absolute left-3 top-2 font-display text-6xl font-extrabold text-cream/90 [text-shadow:0_4px_30px_rgba(0,0,0,.4)]">{rank}</div>}
      <div className="absolute right-3 top-3">
        <span className="rounded-full px-2 py-0.5 font-mono text-[10px] font-bold uppercase tracking-widest text-ink" style={{ background: color }}>
          {EVENT_TYPE_LABEL[event.type]}
        </span>
      </div>
      <div className="absolute inset-x-0 bottom-0 p-3 sm:p-4">
        <div className="font-display text-xl font-extrabold leading-[0.95] tracking-tight text-cream sm:text-2xl">{event.name}</div>
        <div className="mt-1 font-mono text-[10px] uppercase tracking-widest text-cream/70">
          {venue.city} · {event.startDate.slice(0, 4)}
        </div>
        {review?.favouriteMoment && <p className="mt-2 line-clamp-2 font-serif text-sm italic leading-snug text-cream/85">“{review.favouriteMoment}”</p>}
        {review?.rating && <Stars value={review.rating} size={12} className="mt-2 text-lime" />}
      </div>
    </Link>
  );
}

export function UpcomingCard({ entry, days }: { entry: Entry; days: number }) {
  const { event, venue } = entry;
  return (
    <Link href={`/diary/${entry.attendance.id}`} className="group relative flex w-64 shrink-0 flex-col justify-between overflow-hidden rounded-[4px] border border-ink-500 bg-ink-800 p-4 transition hover:border-lime">
      <div className="absolute -right-10 -top-10 h-32 w-32 rounded-full opacity-40 blur-2xl transition group-hover:opacity-70" style={{ background: `hsl(${event.hue} 90% 60%)` }} />
      <div className="relative">
        <Sticker color="lime" rotate={-3}>
          {days <= 0 ? "Tonight!" : days === 1 ? "Tomorrow" : `In ${days} days`}
        </Sticker>
        <div className="mt-4 font-display text-2xl font-extrabold leading-none">{event.name}</div>
        <div className="mt-2 text-sm text-ink-300">
          {venue.name} · {venue.city} {flag(venue.countryCode)}
        </div>
      </div>
      <div className="relative mt-5 flex items-end justify-between">
        <span className="font-mono text-xs uppercase tracking-widest text-cream/80">{fmtRange(event.startDate, event.endDate)}</span>
        <FriendStack friends={entry.friends} size={22} />
      </div>
    </Link>
  );
}
