"use client";

import { motion } from "framer-motion";
import { ArrowUpRight, MapPin, Pencil, Share2, Sparkles } from "lucide-react";
import Link from "next/link";
import { useMemo } from "react";
import { flag } from "@/lib/geo";
import { getCollection, getEntries, getPlanned } from "@/lib/selectors";
import { computeStats, fmtRating } from "@/lib/stats";
import { useStore } from "@/lib/store";
import type { Library } from "@/lib/types";
import { daysUntil, MONTHS_LONG } from "@/lib/util";
import { Artwork } from "./Artwork";
import { ArtistRail, GenreStripe, PersonalityCard, StatBento } from "./blocks";
import { CityMap, type MapPoint } from "./CityMap";
import { PosterCard, TicketCard, UpcomingCard } from "./Ticket";
import { Avatar, Btn, Empty, Kicker, Marquee, Reveal, SectionTitle, Sticker, TextLink } from "./ui";

export function ProfileView({ lib, isOwner }: { lib: Library; isOwner: boolean }) {
  const { toast } = useStore();
  const stats = useMemo(() => computeStats(lib), [lib]);
  const entries = getEntries(lib);
  const planned = getPlanned(lib);
  const collection = useMemo(() => getCollection(lib), [lib]);
  const favourites = lib.favourites.map((id) => entries.find((e) => e.attendance.id === id)).filter((e): e is NonNullable<typeof e> => !!e);
  const topFour = favourites.length ? favourites : [...entries].sort((a, b) => (b.review?.rating ?? 0) - (a.review?.rating ?? 0)).slice(0, 4);
  const u = lib.user;
  const year = new Date().getFullYear();
  const points: MapPoint[] = useMemo(
    () => [
      ...stats.cities.map((c) => ({ city: c.city, countryCode: c.countryCode, lat: c.lat, lng: c.lng, count: c.count })),
      ...planned.filter((p) => !stats.cities.some((c) => c.city === p.venue.city)).map((p) => ({ city: p.venue.city, countryCode: p.venue.countryCode, lat: p.venue.lat, lng: p.venue.lng, count: 1, planned: true })),
    ],
    [stats.cities, planned],
  );

  const share = async () => {
    const url = `${window.location.origin}/u/${u.username}`;
    try {
      if (navigator.share) await navigator.share({ title: `${u.displayName} on Afterset`, text: `${stats.totalEvents} nights of live music. ${stats.personality.name}.`, url });
      else {
        await navigator.clipboard.writeText(url);
        toast("Profile link copied ✦");
      }
    } catch {
      /* the user closed the share sheet */
    }
  };

  if (!entries.length && isOwner)
    return (
      <div className="mx-auto max-w-3xl px-4 py-16 sm:px-6">
        <h1 className="font-display text-huge font-extrabold">Hi {u.displayName.split(" ")[0] || "there"}.</h1>
        <div className="mt-8">
          <Empty title="Your diary is waiting." body="Log your first night and your profile, stats and Wrapped will build themselves." action={<Btn href="/log">Log a night</Btn>} />
        </div>
      </div>
    );

  return (
    <div className="overflow-x-hidden">
      {/* ======================= MASTHEAD ======================= */}
      <section className="relative mx-auto max-w-6xl px-4 pb-10 pt-6 sm:px-6 sm:pt-10">
        <div className="flex items-center justify-between border-b border-cream/15 pb-3 font-mono text-[10px] uppercase tracking-[0.25em] text-ink-300">
          <span>Afterset · Vol. {year - Number(u.joinedAt.slice(0, 4)) + 1}</span>
          <span className="hidden sm:inline">The music ends. The memories don&apos;t.</span>
          <span>Issue Nº {String(stats.totalEvents).padStart(3, "0")}</span>
        </div>

        <div className="relative mt-6 grid gap-6 sm:mt-10 md:grid-cols-[1fr_auto] md:items-end">
          <div>
            <motion.h1 initial={{ opacity: 0, y: 40 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.9, ease: [0.16, 1, 0.3, 1] }} className="font-display text-giant font-extrabold uppercase">
              {u.displayName.split(" ").map((w, i) => (
                <span key={i} className={i % 2 ? "block text-outline" : "block"}>
                  {w}
                </span>
              ))}
            </motion.h1>
            <div className="mt-5 flex max-w-[70%] flex-wrap items-center gap-x-4 gap-y-2 font-mono sm:max-w-none text-xs uppercase tracking-widest text-ink-300">
              <span className="text-lime">@{u.username}</span>
              {u.pronouns && <span>{u.pronouns}</span>}
              {u.homeCity && (
                <span className="inline-flex items-center gap-1">
                  <MapPin size={12} /> {u.homeCity}
                </span>
              )}
              <span>Logging since {u.joinedAt.slice(0, 4)}</span>
            </div>
            {u.bio && <p className="mt-4 max-w-xl font-serif text-2xl italic leading-snug text-cream/90 sm:text-3xl">“{u.bio}”</p>}
            <div className="mt-6 flex flex-wrap gap-2">
              <Btn href="/wrapped" variant="lime">
                <Sparkles size={16} /> Generate my recap
              </Btn>
              <Btn onClick={share} variant="ghost">
                <Share2 size={16} /> Share profile
              </Btn>
              {isOwner && (
                <Btn href="/settings" variant="ghost">
                  <Pencil size={15} /> Edit
                </Btn>
              )}
            </div>
          </div>

          <motion.div initial={{ scale: 0.6, rotate: -20, opacity: 0 }} animate={{ scale: 1, rotate: -6, opacity: 1 }} transition={{ type: "spring", bounce: 0.45, duration: 1, delay: 0.2 }} className="absolute right-0 top-0 md:relative">
            <div className="relative h-24 w-24 sm:h-56 sm:w-56">
              <div className="absolute inset-0 overflow-hidden rounded-full ring-4 ring-lime">
                {u.avatarUrl ? <Avatar name={u.displayName} hue={300} src={u.avatarUrl} size={224} className="h-full w-full ring-0" /> : <Artwork seed={42} hue={275} variant="stage" />}
              </div>
              <Sticker color="pink" rotate={12} className="absolute -bottom-3 right-0 text-[10px] sm:-left-6 sm:right-auto sm:text-xs">
                {stats.personality.name.replace("The ", "")}
              </Sticker>
            </div>
          </motion.div>
        </div>
      </section>

      <Marquee items={stats.topArtists.slice(0, 14).map((a) => a.item.name)} className="border-y border-cream/10 bg-ink-800 py-3 font-display text-2xl font-extrabold uppercase text-cream/90 sm:text-4xl" />

      <div className="mx-auto max-w-6xl space-y-20 px-4 py-14 sm:space-y-28 sm:px-6">
        {/* ======================= PERSONALITY ======================= */}
        <Reveal>
          <PersonalityCard p={stats.personality} />
        </Reveal>

        {/* ======================= STATS ======================= */}
        <section>
          <SectionTitle kicker="Lifetime, all calculated from the diary" title={<>The numbers.</>} action={<TextLink href="/stats">All stats</TextLink>} />
          <StatBento s={stats} />
          <div className="mt-3 grid gap-2 sm:grid-cols-3 sm:gap-3">
            {stats.mostSeenArtist && (
              <Link href={`/artists/${stats.mostSeenArtist.item.id}`} className="group flex items-center justify-between rounded-[4px] border border-ink-500 p-4 transition hover:border-lime">
                <div>
                  <Kicker>Most seen</Kicker>
                  <div className="mt-1 font-display text-2xl font-extrabold">{stats.mostSeenArtist.item.name}</div>
                </div>
                <span className="font-display text-4xl font-extrabold text-lime">×{stats.mostSeenArtist.count}</span>
              </Link>
            )}
            {stats.busiestMonth && (
              <div className="flex items-center justify-between rounded-[4px] border border-ink-500 p-4">
                <div>
                  <Kicker>Loudest month</Kicker>
                  <div className="mt-1 font-display text-2xl font-extrabold">{MONTHS_LONG[stats.busiestMonth.month]}</div>
                </div>
                <span className="font-display text-4xl font-extrabold text-pink">{stats.busiestMonth.count}</span>
              </div>
            )}
            {stats.topCompanion && (
              <div className="flex items-center justify-between rounded-[4px] border border-ink-500 p-4">
                <div>
                  <Kicker>Ride or die</Kicker>
                  <div className="mt-1 font-display text-2xl font-extrabold">{stats.topCompanion.item.name.split(" ")[0]}</div>
                </div>
                <Avatar name={stats.topCompanion.item.name} hue={stats.topCompanion.item.hue} size={44} />
              </div>
            )}
          </div>
        </section>

        {/* ======================= TOP FOUR ======================= */}
        <section>
          <SectionTitle kicker="Pinned forever" title={<>Top four nights<span className="text-lime">.</span></>} action={isOwner ? <TextLink href="/diary">Choose</TextLink> : undefined} />
          <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
            {topFour.map((e, i) => (
              <Reveal key={e.attendance.id} delay={i * 0.08}>
                <div style={{ transform: `rotate(${[-1.5, 1, -0.5, 1.5][i]}deg)` }}>
                  <PosterCard entry={e} rank={i + 1} />
                </div>
              </Reveal>
            ))}
          </div>
          {!favourites.length && isOwner && <p className="mt-3 text-sm text-ink-300">Showing your top-rated nights. Pin favourites from any diary entry.</p>}
        </section>

        {/* ======================= RECENT ======================= */}
        <section>
          <SectionTitle kicker="Freshly torn stubs" title="Recently." action={<TextLink href="/diary">Full diary</TextLink>} />
          <div className="grid gap-3 lg:grid-cols-2">
            {entries.slice(0, 4).map((e, i) => (
              <TicketCard key={e.attendance.id} entry={e} index={i} />
            ))}
          </div>
        </section>

        {/* ======================= ARTISTS ======================= */}
        <section>
          <SectionTitle kicker={`${stats.uniqueArtists} collected`} title={<>The collection<span className="text-pink">.</span></>} action={<TextLink href="/artists">See all</TextLink>} />
          <ArtistRail items={collection.slice(0, 16)} />
        </section>

        {/* ======================= GENRES + MAP ======================= */}
        <section className="grid gap-12 lg:grid-cols-5 lg:gap-8">
          <div className="lg:col-span-2">
            <SectionTitle kicker="By sets seen" title="Sound of you." />
            <GenreStripe genres={stats.genres} />
          </div>
          <div className="lg:col-span-3">
            <SectionTitle kicker={`${stats.cities.length} cities · ${stats.countries.length} countries`} title="Where it happened." />
            <CityMap points={points} className="aspect-[4/3] rounded-[4px] sm:aspect-[16/10]" />
            <div className="mt-3 flex flex-wrap gap-1.5">
              {stats.cities.map((c) => (
                <span key={c.city} className="rounded-full border border-ink-500 px-2.5 py-1 text-xs">
                  {flag(c.countryCode)} {c.city} <span className="font-mono text-ink-300">{c.count}</span>
                </span>
              ))}
            </div>
          </div>
        </section>

        {/* ======================= UPCOMING ======================= */}
        <section>
          <SectionTitle kicker="Countdown" title={<>Coming up<span className="text-lavender">.</span></>} action={isOwner ? <TextLink href="/log?status=planned">Add plans</TextLink> : undefined} />
          {planned.length ? (
            <div className="no-scrollbar -mx-4 flex gap-3 overflow-x-auto px-4 pb-2 sm:-mx-6 sm:px-6">
              {planned.map((p) => (
                <UpcomingCard key={p.attendance.id} entry={p} days={daysUntil(p.event.startDate)} />
              ))}
            </div>
          ) : (
            <p className="text-ink-300">Nothing planned yet.</p>
          )}
        </section>

        {/* ======================= RECAP CTA ======================= */}
        <Reveal>
          <Link href="/wrapped" className="group relative block overflow-hidden rounded-[4px] bg-cobalt p-8 sm:p-14">
            <div className="absolute inset-0 opacity-60 mix-blend-screen">
              <Artwork seed={7} hue={250} variant="laser" crowd />
            </div>
            <div className="relative">
              <Sticker color="lime" rotate={-4}>
                New · {year} edition
              </Sticker>
              <h2 className="mt-6 font-display text-huge font-extrabold uppercase text-cream">
                Live Music
                <br />
                Wrapped
              </h2>
              <p className="mt-3 max-w-md font-serif text-xl italic text-cream/85">
                Your year in sweat, sunsets and basslines. {fmtRating(stats.avgRating)}★ average. Ready when you are.
              </p>
              <span className="mt-6 inline-flex items-center gap-2 rounded-full bg-cream px-5 py-3 font-display text-sm font-extrabold uppercase text-ink transition group-hover:bg-lime">
                Play my recap <ArrowUpRight size={16} />
              </span>
            </div>
          </Link>
        </Reveal>
      </div>
    </div>
  );
}
