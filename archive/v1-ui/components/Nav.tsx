"use client";

import { AnimatePresence, motion } from "framer-motion";
import { BarChart3, BookOpen, Disc3, Plus, Settings, Sparkles, User } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useStore } from "@/lib/store";
import { cn } from "@/lib/util";

export function Logo({ className }: { className?: string }) {
  return (
    <Link href="/" className={cn("group inline-flex items-baseline gap-0.5 font-display text-2xl font-extrabold tracking-tight", className)} aria-label="Afterset home">
      after<span className="text-lime transition group-hover:text-pink">set</span>
      <span className="ml-0.5 inline-block h-2 w-2 translate-y-[-2px] animate-pulseglow rounded-full bg-pink" />
    </Link>
  );
}

export function Nav() {
  const pathname = usePathname();
  const { lib, mode } = useStore();
  if (pathname.startsWith("/wrapped")) return null;
  const profile = `/u/${lib.user.username}`;
  const links = [
    { href: profile, label: "Profile", icon: User, match: (p: string) => p.startsWith("/u/") },
    { href: "/diary", label: "Diary", icon: BookOpen, match: (p: string) => p.startsWith("/diary") },
    { href: "/artists", label: "Artists", icon: Disc3, match: (p: string) => p.startsWith("/artists") },
    { href: "/stats", label: "Stats", icon: BarChart3, match: (p: string) => p.startsWith("/stats") },
  ];

  return (
    <>
      <header className="sticky top-0 z-40 border-b border-white/5 bg-ink/75 backdrop-blur-xl">
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-4 px-4 sm:h-16 sm:px-6">
          <Logo />
          <nav className="hidden items-center gap-1 md:flex">
            {links.map((l) => (
              <Link key={l.href} href={l.href} className={cn("relative rounded-full px-4 py-2 text-sm font-semibold transition", l.match(pathname) ? "text-ink" : "text-cream/70 hover:text-cream")}>
                {l.match(pathname) && <motion.span layoutId="navpill" className="absolute inset-0 -z-10 rounded-full bg-cream" transition={{ type: "spring", bounce: 0.25, duration: 0.5 }} />}
                {l.label}
              </Link>
            ))}
          </nav>
          <div className="flex items-center gap-2">
            {mode === "demo" && (
              <Link href="/settings" className="hidden rounded-full border border-lavender/40 px-2.5 py-1 font-mono text-[10px] uppercase tracking-widest text-lavender lg:inline-block" title="Saved in this browser. Connect Supabase in Settings.">
                Demo mode
              </Link>
            )}
            <Link href="/wrapped" className="inline-flex items-center gap-1.5 rounded-full bg-gradient-to-r from-pink via-lavender to-lime px-3.5 py-2 font-display text-xs font-extrabold uppercase tracking-wide text-ink transition hover:brightness-110 active:scale-95">
              <Sparkles size={14} /> Wrapped
            </Link>
            <Link href="/log" className="hidden items-center gap-1.5 rounded-full bg-lime px-4 py-2 font-display text-xs font-extrabold uppercase tracking-wide text-ink transition hover:shadow-[0_0_0_4px_rgba(212,255,58,.25)] active:scale-95 md:inline-flex">
              <Plus size={15} strokeWidth={3} /> Log a night
            </Link>
            <Link href="/settings" aria-label="Settings" className={cn("rounded-full p-2 text-cream/70 transition hover:bg-ink-700 hover:text-cream", pathname === "/settings" && "text-lime")}>
              <Settings size={18} />
            </Link>
          </div>
        </div>
      </header>

      {/* Mobile tab bar */}
      <nav className="fixed inset-x-0 bottom-0 z-40 border-t border-white/10 bg-ink/90 pb-[env(safe-area-inset-bottom)] backdrop-blur-xl md:hidden" aria-label="Primary">
        <div className="mx-auto grid h-16 max-w-md grid-cols-5 items-center">
          {links.slice(0, 2).map((l) => (
            <TabLink key={l.href} {...l} active={l.match(pathname)} />
          ))}
          <div className="flex justify-center">
            <Link href="/log" aria-label="Log a night" className="-mt-7 flex h-14 w-14 items-center justify-center rounded-full bg-lime text-ink shadow-[0_8px_30px_-4px_rgba(212,255,58,.6)] ring-4 ring-ink transition active:scale-90">
              <Plus size={26} strokeWidth={3} />
            </Link>
          </div>
          {links.slice(2).map((l) => (
            <TabLink key={l.href} {...l} active={l.match(pathname)} />
          ))}
        </div>
      </nav>
    </>
  );
}

function TabLink({ href, label, icon: Icon, active }: { href: string; label: string; icon: typeof User; active: boolean }) {
  return (
    <Link href={href} className={cn("flex flex-col items-center gap-0.5 text-[10px] font-semibold uppercase tracking-wider transition", active ? "text-lime" : "text-cream/55")}>
      <Icon size={20} strokeWidth={active ? 2.6 : 2} />
      {label}
    </Link>
  );
}

export function Toasts() {
  const { toasts } = useStore();
  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-24 z-[100] flex flex-col items-center gap-2 px-4 md:bottom-8">
      <AnimatePresence>
        {toasts.map((t) => (
          <motion.div
            key={t.id}
            initial={{ opacity: 0, y: 20, scale: 0.9, rotate: -2 }}
            animate={{ opacity: 1, y: 0, scale: 1, rotate: -1 }}
            exit={{ opacity: 0, y: 10, scale: 0.95 }}
            className={cn("rounded-full px-5 py-2.5 font-display text-sm font-extrabold text-ink shadow-2xl", { lime: "bg-lime", pink: "bg-pink", lavender: "bg-lavender" }[t.tone ?? "lime"])}
            role="status"
          >
            {t.message}
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  );
}
