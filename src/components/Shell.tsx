"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { loadPublicProfile, supabaseConfigured } from "@/lib/providers/supabase";
import { useStore } from "@/lib/store";
import type { Library } from "@/lib/types";
import { cn } from "@/lib/util";
import { Avatar, Btn, Icon, Logo } from "./ui";

/** Signed-in top bar (desktop) and bottom bar (mobile). Signed-out visitors get a slim bar with Sign in. */
export function Nav() {
  const { lib, signedIn, ready } = useStore();
  const path = usePathname();
  const router = useRouter();
  const [q, setQ] = useState("");
  const u = lib.user.username;
  const section = path === "/" ? "Home" : path.startsWith(`/${u}/diary`) ? "Diary" : path.startsWith(`/${u}/list`) ? "Lists" : path.startsWith(`/${u}/stats`) ? "Stats" : path === `/${u}` ? "Profile" : "";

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

  const links = [
    { label: "Home", href: "/" },
    { label: "Diary", href: `/${u}/diary` },
    { label: "Lists", href: `/${u}/lists` },
    { label: "Stats", href: `/${u}/stats` },
  ];
  return (
    <>
      <header className="ps-nav">
        <div className="ps-nav-inner">
          <Logo />
          <nav aria-label="Main">
            {links.map((l) => (
              <Link key={l.label} href={l.href} className={cn(section === l.label && "active")} aria-current={section === l.label ? "page" : undefined}>
                {l.label}
              </Link>
            ))}
          </nav>
          <form
            role="search"
            onSubmit={(e) => {
              e.preventDefault();
              router.push(`/search?q=${encodeURIComponent(q)}`);
            }}
          >
            <label>
              <Icon name="search" size={16} />
              <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search Afterset" aria-label="Search Afterset" />
            </label>
          </form>
          <Btn primary icon="plus" href="/add">
            Add a show
          </Btn>
          <Link href="/search" className="nav-icon mobile-only" aria-label="Search">
            <Icon name="search" />
          </Link>
          <Link href={`/${u}`} aria-label="Your profile" className="nav-avatar">
            <Avatar name={lib.user.displayName} url={lib.user.avatarUrl} />
          </Link>
        </div>
      </header>
      <nav className="ps-mobile-nav" aria-label="Main">
        <Link href="/" className={cn(section === "Home" && "active")}>
          <Icon name="home" />
          <span>Home</span>
        </Link>
        <Link href={`/${u}/diary`} className={cn(section === "Diary" && "active")}>
          <Icon name="book" />
          <span>Diary</span>
        </Link>
        <Link href="/add" className="add" aria-label="Add a show">
          <Icon name="plus" size={22} />
        </Link>
        <Link href={`/${u}/lists`} className={cn(section === "Lists" && "active")}>
          <Icon name="list" />
          <span>Lists</span>
        </Link>
        <Link href={`/${u}`} className={cn(section === "Profile" && "active")}>
          <Icon name="user" />
          <span>Profile</span>
        </Link>
      </nav>
    </>
  );
}

export function Screen({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div className="product-screen">
      <Nav />
      <main className={cn("ps-shell", className)}>{children}</main>
    </div>
  );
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
