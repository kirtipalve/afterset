"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { loadPublicProfile, supabaseConfigured } from "@/lib/providers/supabase";
import { useStore } from "@/lib/store";
import type { Library } from "@/lib/types";
import { cn } from "@/lib/util";
import { Avatar, Btn, Icon, Logo, type IconName } from "./ui";

/**
 * Signed in: a 64px icon rail on desktop that widens over the page on hover or keyboard
 * focus (no layout shift), and a bottom bar on phones. Signed out: a slim bar with Sign in.
 */
export function Nav() {
  const { lib, signedIn, ready } = useStore();
  const path = usePathname();
  const u = lib.user.username;
  const links: { label: string; href: string; icon: IconName }[] = [
    { label: "Home", href: "/", icon: "home" },
    { label: "Search", href: "/search", icon: "search" },
    { label: "Diary", href: `/${u}/diary`, icon: "book" },
    { label: "Stats", href: `/${u}/stats`, icon: "chart" },
  ];
  // Diary is the archive: lists, reviews, want-to-see and entries all live under it.
  const active = (href: string) =>
    href === "/"
      ? path === "/"
      : path === href || path.startsWith(href + "/") || (href.endsWith("/diary") && ["lists", "list", "reviews", "want-to-see", "entry"].some((x) => path.startsWith(`/${u}/${x}`)));
  const profileActive = path === `/${u}`;

  if (ready && !signedIn)
    return (
      <header className="ps-nav">
        <div className="ps-nav-inner">
          <Logo />
          <div className="nav-right">
            <Link href="/search" className="nav-icon" aria-label="Search">
              <Icon name="search" />
            </Link>
            <Btn primary href={`/sign-in?next=${encodeURIComponent(path)}`}>
              Sign in
            </Btn>
          </div>
        </div>
      </header>
    );

  const item = (l: { label: string; href: string; icon: IconName }, on: boolean, size = 21) => (
    <Link key={l.label} href={l.href} aria-label={l.label} aria-current={on ? "page" : undefined} className={cn(on && "active")}>
      <Icon name={l.icon} size={size} />
      <span>{l.label}</span>
    </Link>
  );
  return (
    <>
      <aside className="after-rail" aria-label="Main navigation">
        <Link href="/" className="after-rail-brand" aria-label="Afterset home">
          a<span>.</span>
        </Link>
        <nav>
          {links.map((l) => item(l, active(l.href)))}
          {item({ label: "Log a show", href: "/add", icon: "plus" }, path === "/add")}
        </nav>
        <nav className="after-rail-bottom" aria-label="Account">
          {item({ label: "Settings", href: "/settings", icon: "settings" }, path.startsWith("/settings"))}
          <Link href={`/${u}`} aria-label="Profile" aria-current={profileActive ? "page" : undefined} className={cn(profileActive && "active")}>
            <Avatar name={lib.user.displayName} url={lib.user.avatarUrl} />
            <span>Profile</span>
          </Link>
        </nav>
      </aside>
      <nav className="after-mobile-nav" aria-label="Main navigation">
        {links.map((l) => item(l, active(l.href), 22))}
        {item({ label: "Log a show", href: "/add", icon: "plus" }, path === "/add", 22)}
        {item({ label: "Profile", href: `/${u}`, icon: "user" }, profileActive, 22)}
      </nav>
    </>
  );
}

export function Screen({ children, className, ambient }: { children: ReactNode; className?: string; ambient?: boolean }) {
  const { signedIn, ready } = useStore();
  return (
    <div className={cn("product-screen", ready && signedIn && "after-signed-in")}>
      {ambient && <Ambient />}
      <Nav />
      <main className={cn("ps-shell", className)}>{children}</main>
    </div>
  );
}

/** Soft plum and amber glow behind a page, drifting slowly, with a little grain. */
export function Ambient() {
  return <div className="ambient" aria-hidden="true" />;
}

export function Toasts() {
  const { toasts, dismissToast } = useStore();
  return (
    <div className="toast-stack" aria-live="polite">
      {toasts.map((t) => (
        <div key={t.id} className={cn("toast", t.tone === "error" && "error")}>
          <span>
            <Icon name={t.tone === "error" ? "close" : "check"} size={15} />
          </span>
          <p>
            <strong>{t.message}</strong>
            {t.detail && <small>{t.detail}</small>}
          </p>
          <button type="button" onClick={() => dismissToast(t.id)} aria-label="Dismiss">
            <Icon name="close" size={16} />
          </button>
        </div>
      ))}
    </div>
  );
}

/** Blank page while saved data loads, so nothing flashes. */
export function Loading() {
  return <div className="loading" aria-busy="true" />;
}

/** Sends signed-out visitors to /sign-in and brings them back afterwards. */
export function RequireSignIn({ children }: { children: ReactNode }) {
  const { ready, signedIn } = useStore();
  const router = useRouter();
  const path = usePathname();
  useEffect(() => {
    if (ready && !signedIn) router.replace(`/sign-in?next=${encodeURIComponent(path)}`);
  }, [ready, signedIn, router, path]);
  if (!ready || !signedIn) return <Loading />;
  return <>{children}</>;
}

/**
 * The library behind /[username] pages. Your own comes from the store.
 * Other people's come from Supabase when it's connected.
 */
export function useProfile(username: string): { lib: Library | null; owner: boolean; status: "loading" | "ok" | "missing" } {
  const store = useStore();
  // With Supabase on, only a signed-in owner reads their own library from the store; everyone else reads the database
  const mine = (!supabaseConfigured || store.signedIn) && decodeURIComponent(username).toLowerCase() === store.lib.user.username.toLowerCase();
  const [other, setOther] = useState<{ name: string; lib: Library | null } | null>(null);
  useEffect(() => {
    if (!store.ready || mine || !supabaseConfigured) return;
    let live = true;
    loadPublicProfile(decodeURIComponent(username).toLowerCase())
      .then((l) => live && setOther({ name: username, lib: l }))
      .catch(() => live && setOther({ name: username, lib: null }));
    return () => {
      live = false;
    };
  }, [store.ready, mine, username]);

  if (!store.ready) return { lib: null, owner: false, status: "loading" };
  if (mine) {
    const owner = store.signedIn;
    // A private profile is only visible to its owner
    if (!owner && store.lib.user.isPublic === false) return { lib: null, owner: false, status: "missing" };
    return { lib: store.lib, owner, status: "ok" };
  }
  if (!supabaseConfigured) return { lib: null, owner: false, status: "missing" };
  if (!other || other.name !== username) return { lib: null, owner: false, status: "loading" };
  return { lib: other.lib, owner: false, status: other.lib ? "ok" : "missing" };
}

export function NotFoundBlock({ title = "This show isn’t on the lineup.", body = "The page may have moved, or never existed in the first place." }: { title?: string; body?: string }) {
  return (
    <div className="not-found-block">
      <strong>404</strong>
      <h1>{title}</h1>
      <p>{body}</p>
      <Btn href="/">Back home</Btn>
    </div>
  );
}

/** Tabs shared by every /[username] page. */
export function profileTabs(username: string) {
  return [
    { label: "Profile", href: `/${username}` },
    { label: "Diary", href: `/${username}/diary` },
    { label: "Reviews", href: `/${username}/reviews` },
    { label: "Lists", href: `/${username}/lists` },
    { label: "Want to see", href: `/${username}/want-to-see` },
    { label: "Stats", href: `/${username}/stats` },
  ];
}
