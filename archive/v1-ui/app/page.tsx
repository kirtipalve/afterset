"use client";

import { motion } from "framer-motion";
import { ArrowUpRight, BarChart3, BookOpen, Disc3, Sparkles } from "lucide-react";
import Link from "next/link";
import { useMemo } from "react";
import { Artwork } from "@/components/Artwork";
import { PosterCard } from "@/components/Ticket";
import { AnimatedNumber, Btn, Kicker, Marquee, Sticker } from "@/components/ui";
import { getEntries } from "@/lib/selectors";
import { computeStats } from "@/lib/stats";
import { useStore } from "@/lib/store";

export default function Home() {
  const { lib } = useStore();
  const stats = useMemo(() => computeStats(lib), [lib]);
  const entries = getEntries(lib);
  const showcase = [...entries].sort((a, b) => (b.review?.rating ?? 0) - (a.review?.rating ?? 0) || b.photos.length - a.photos.length).slice(0, 3);

  return (
    <div className="overflow-x-hidden">
      <section className="relative mx-auto grid min-h-[calc(100dvh-4rem)] max-w-6xl items-center gap-10 px-4 py-10 sm:px-6 lg:grid-cols-[1.25fr_1fr]">
        <div className="relative z-10">
          <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }}>
            <Sticker color="lavender" rotate={-3}>
              Your live music diary
            </Sticker>
          </motion.div>
          <h1 className="mt-6 font-display text-[clamp(3.4rem,11vw,8.5rem)] font-extrabold uppercase leading-[0.82] tracking-[-0.05em]">
            {["The music", "ends."].map((l, i) => (
              <motion.span key={l} className="block" initial={{ opacity: 0, y: 50 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.15 + i * 0.1, duration: 0.8, ease: [0.16, 1, 0.3, 1] }}>
                {l}
              </motion.span>
            ))}
            <motion.span className="block text-lime" initial={{ opacity: 0, y: 50 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.4, duration: 0.8, ease: [0.16, 1, 0.3, 1] }}>
              The memories
            </motion.span>
            <motion.span className="block font-serif font-normal normal-case italic tracking-tight text-pink" initial={{ opacity: 0, y: 50 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.5, duration: 0.8, ease: [0.16, 1, 0.3, 1] }}>
              don&apos;t.
            </motion.span>
          </h1>
          <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.8 }} className="mt-6 max-w-md text-lg text-cream/75">
            Log every concert, festival, DJ set and 4am rave. Collect the artists you&apos;ve seen. Find out what your live music life says about you.
          </motion.p>
          <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.9 }} className="mt-8 flex flex-wrap gap-3">
            <Btn href={`/u/${lib.user.username}`}>
              See the demo profile <ArrowUpRight size={16} />
            </Btn>
            <Btn href="/log" variant="ghost">
              Log a night
            </Btn>
          </motion.div>
        </div>

        {/* Floating poster stack */}
        <div className="relative mx-auto h-[420px] w-full max-w-[420px] sm:h-[520px]">
          {showcase.map((e, i) => (
            <motion.div
              key={e.attendance.id}
              className="absolute w-[58%]"
              style={{ left: ["0%", "38%", "16%"][i], top: ["4%", "14%", "44%"][i], zIndex: [1, 2, 3][i] }}
              initial={{ opacity: 0, y: 60, rotate: 0 }}
              animate={{ opacity: 1, y: 0, rotate: [-8, 7, -2][i] }}
              transition={{ delay: 0.3 + i * 0.15, type: "spring", bounce: 0.35, duration: 1.1 }}
              whileHover={{ scale: 1.04, rotate: 0, zIndex: 10 }}
            >
              <PosterCard entry={e} className="shadow-[0_30px_60px_-20px_rgba(0,0,0,.8)]" />
            </motion.div>
          ))}
          <motion.div initial={{ scale: 0 }} animate={{ scale: 1, rotate: 10 }} transition={{ delay: 1.1, type: "spring" }} className="absolute -right-1 top-0 z-20 sm:right-2">
            <Sticker color="lime" rotate={10} className="px-4 py-2 text-sm">
              {stats.uniqueArtists} artists live ✦
            </Sticker>
          </motion.div>
        </div>
      </section>

      <Marquee items={["Concerts", "Festivals", "DJ sets", "Raves", "Gigs", "Sunrise sets", "Encores", "Ticket stubs"]} className="-rotate-1 bg-lime py-3 font-display text-3xl font-extrabold uppercase text-ink sm:text-5xl" />

      <section className="mx-auto max-w-6xl px-4 py-24 sm:px-6">
        <Kicker>The demo diary, live</Kicker>
        <div className="mt-6 grid grid-cols-2 gap-2 sm:grid-cols-4 sm:gap-3">
          {[
            { n: stats.totalEvents, l: "nights", c: "bg-pink text-ink" },
            { n: stats.uniqueArtists, l: "artists", c: "bg-lavender text-ink" },
            { n: stats.cities.length, l: "cities", c: "bg-cobalt text-cream" },
            { n: stats.festivals, l: "festivals", c: "bg-cream text-ink" },
          ].map((s) => (
            <div key={s.l} className={`rounded-[4px] p-5 ${s.c}`}>
              <AnimatedNumber value={s.n} className="block font-display text-7xl font-extrabold leading-none tracking-tighter sm:text-8xl" />
              <div className="mt-2 font-serif text-xl italic">{s.l}</div>
            </div>
          ))}
        </div>

        <div className="mt-20 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {[
            { href: "/diary", icon: BookOpen, t: "A diary of tickets", b: "Every night as a collectible digital stub, with photos, friends, ratings and the moment you'll never forget." },
            { href: "/artists", icon: Disc3, t: "Your artist collection", b: "Every artist you've seen live, how many times, and the bucket list for the ones still to come." },
            { href: "/stats", icon: BarChart3, t: "Stats with swagger", b: "Busiest months, taste evolution, your ride-or-die gig buddy. All calculated from what you've logged." },
            { href: "/wrapped", icon: Sparkles, t: "Live Music Wrapped", b: "A full-screen story recap of your year, with share cards sized for Instagram Stories." },
          ].map((f, i) => (
            <Link key={f.href} href={f.href} className="group relative overflow-hidden rounded-[4px] border border-ink-500 p-6 transition hover:-translate-y-1 hover:border-lime">
              <div className="absolute -right-6 -top-6 h-28 w-28 overflow-hidden rounded-full opacity-60 transition group-hover:opacity-100">
                <Artwork seed={i * 17 + 3} hue={[320, 260, 75, 220][i]} variant="halo" crowd={false} />
              </div>
              <f.icon className="relative text-lime" />
              <div className="relative mt-10 font-display text-2xl font-extrabold leading-none">{f.t}</div>
              <p className="relative mt-3 text-sm text-ink-300">{f.b}</p>
            </Link>
          ))}
        </div>
      </section>

      <footer className="border-t border-cream/10 px-4 py-10 text-center font-mono text-xs uppercase tracking-widest text-ink-300">
        Afterset · a passion project for people who stay for the encore
      </footer>
    </div>
  );
}
