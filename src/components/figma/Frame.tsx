"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, type ReactNode } from "react";
import { useAmbientSound } from "@/components/AmbientSound";
import { useStore } from "@/lib/store";
import { Aura, Image, dark, icon, nameOf } from "./kit";

const navItems = ["home", "diary", "stats", "settings", "profile"] as const;
type NavItem = (typeof navItems)[number];

/** The Figma navigation: a 64px rail (180px on hover or focus at desktop) and a bottom bar on phones. */
export function Navigation({ reveal }: { reveal: boolean }) {
  const { lib } = useStore();
  const path = usePathname();
  const u = lib.user.username;
  const href: Record<NavItem, string> = { home: "/", diary: `/${u}/diary`, stats: `/${u}/stats`, settings: "/settings", profile: `/${u}` };
  // Diary is the archive: lists, reviews, want-to-see and entries live under it.
  const current: NavItem | undefined =
    path === "/" ? "home"
    : path.startsWith("/settings") ? "settings"
    : path === `/${u}` ? "profile"
    : path.startsWith(`/${u}/stats`) ? "stats"
    : ["diary", "lists", "list", "reviews", "want-to-see", "entry"].some((x) => path.startsWith(`/${u}/${x}`)) ? "diary"
    : undefined;
  return (
    <nav aria-label="Afterset" data-reveal-motion={reveal ? "34:1416" : undefined}
      className="figma-nav group fixed inset-x-0 bottom-0 z-20 flex h-[calc(68px+env(safe-area-inset-bottom))] bg-[#131f2b] pb-[env(safe-area-inset-bottom)] sm:inset-y-0 sm:right-auto sm:h-dvh sm:w-16 sm:flex-col sm:overflow-hidden sm:pt-5 sm:pb-4 lg:transition-[width] lg:duration-250 lg:ease-out lg:focus-within:w-[180px] lg:hover:w-[180px]">
      <div className="mb-5 ml-5 hidden h-9 shrink-0 items-center gap-3 sm:flex"><picture className="shrink-0"><source media="(min-width: 1024px)" srcSet={`/assets/${icon.sideWave}`} /><Image file={icon.wave} /></picture><span className="font-heavy text-[20px] font-extrabold opacity-0 transition-opacity lg:group-focus-within:opacity-100 lg:group-hover:opacity-100">afterset</span></div>
      {navItems.map((item) => <Link key={item} href={href[item]} aria-label={nameOf(item)} aria-current={current === item ? "page" : undefined}
        className={`${item === "settings" ? "hidden sm:mt-auto sm:flex" : "flex"} group/nav relative min-h-11 min-w-0 flex-1 cursor-pointer flex-col items-center justify-center gap-[7px] aria-[current=page]:bg-[#302634] sm:mx-2.5 sm:my-1 sm:flex-none sm:flex-row sm:justify-start sm:gap-4 sm:rounded-lg sm:pl-3 lg:aria-[current=page]:bg-transparent`}>
        {current === item && <span aria-hidden="true" data-reveal-motion={reveal ? "34:1417" : undefined} className="absolute -left-2.5 hidden h-6 w-[3px] rounded-r bg-ice lg:block" />}
        {item === "profile" ? <><Image file={icon.profile} className="sm:hidden" /><Image file={lib.user.avatarUrl} fallback={lib.user.displayName.slice(0, 1).toUpperCase() || "A"} className="hidden size-[30px] rounded-full object-cover sm:block sm:-ml-[5px]" /></> : <Image file={icon[item]} className="shrink-0" />}
        <span className="font-strong text-[10px] font-bold tracking-[.7px] text-muted group-aria-[current=page]/nav:text-ice sm:opacity-0 lg:text-[14px] lg:tracking-normal lg:transition-opacity lg:group-focus-within:opacity-100 lg:group-hover:opacity-100">{nameOf(item)}</span>
      </Link>)}
    </nav>
  );
}

/** Focus the page on arrival, as the export does when the screen changes. */
function useFocusOnArrival() {
  const main = useRef<HTMLElement>(null);
  useEffect(() => { main.current?.focus({ preventScroll: true }); }, []);
  return main;
}

/** Signed-in frame. `figma` pages use the export's content column; legacy pages keep their own. */
export function AppFrame({ children, home, reveal = false, legacyClassName }: { children: ReactNode; home?: boolean; reveal?: boolean; legacyClassName?: string }) {
  const main = useFocusOnArrival();
  return (
    <div className="relative isolate min-h-dvh w-full bg-night font-regular text-ink [color-scheme:dark]">
      {home && <Aura home reveal={reveal} />}
      <Navigation reveal={reveal} />
      {legacyClassName !== undefined
        ? <main ref={main} tabIndex={-1} className="relative pb-[100px] outline-none sm:ml-16 sm:pb-8"><div className={legacyClassName}>{children}</div></main>
        : <main ref={main} tabIndex={-1} className="relative animate-[afterset-enter_180ms_ease-out] px-5 pt-8 pb-[100px] outline-none sm:ml-16 sm:px-9 sm:pt-11 sm:pb-8 lg:px-12">
          <div className="mx-auto w-full max-w-[1032px]">{children}</div>
        </main>}
    </div>
  );
}

/** Landing, sign-in and onboarding frame: the public aura and the wordmark. */
export function PublicFrame({ children, signInLink }: { children: ReactNode; signInLink?: boolean }) {
  return (
    <div className="relative isolate min-h-dvh w-full bg-night font-regular text-ink [color-scheme:dark]">
      <Aura />
      <header className="relative z-10 mx-auto flex w-full items-center justify-between px-[clamp(20px,3.8vw,55px)] pt-[clamp(18px,2.4vw,35px)]">
        <Link href="/" className="flex min-h-11 cursor-pointer items-center gap-[9px] rounded-md font-heavy text-[26px] font-extrabold tracking-[-.26px]" aria-label="Afterset landing"><Image file={icon.wave} />afterset</Link>
        {signInLink && <Link href="/sign-in" className={dark}>Sign in</Link>}
      </header>
      {children}
    </div>
  );
}

/** The export's "♪ Sound off" control, playing the app's ambient MP3. Muted until pressed. */
export function SoundToggle() {
  const { element, playing, error, toggle } = useAmbientSound();
  return (
    <div className="flex flex-wrap items-center gap-3">
      {element}
      <button type="button" className={dark} aria-pressed={playing} onClick={toggle}>♪ &nbsp;Sound {playing ? "on" : "off"}</button>
      {error && <span role="status" className="text-sm text-ink">Audio is unavailable.</span>}
    </div>
  );
}

/** A Figma screen: the app frame when signed in, the public frame for visitors to shared pages. */
export function FigmaScreen({ children }: { children: ReactNode }) {
  const { signedIn } = useStore();
  if (signedIn) return <AppFrame>{children}</AppFrame>;
  return (
    <PublicFrame signInLink>
      <main className="relative animate-[afterset-enter_180ms_ease-out] px-5 pt-8 pb-16 sm:px-9 sm:pt-11 lg:px-12">
        <div className="mx-auto w-full max-w-[1032px]">{children}</div>
      </main>
    </PublicFrame>
  );
}
