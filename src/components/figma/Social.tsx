"use client";

/**
 * Social pieces, built from the Figma export's parts (buttons, fields, Dialog, panel cards):
 * follow buttons, follower lists, username search, requests, companion tags and blocked accounts.
 * The rules live in the database; these components only show what it returns.
 */
import Link from "next/link";
import { useCallback, useEffect, useId, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { refreshSocialCounts, social, socialReadable, useSocialAvailable, useSocialCounts, PAGE, type Companion, type FollowRequest, type ProfileSummary, type Relation, type TagRequest, type UserCard } from "@/lib/social";
import { useStore } from "@/lib/store";
import { Dialog, dark, field, light, toolbar } from "./kit";

type Person = Pick<UserCard, "id" | "username" | "displayName" | "avatarUrl">;

const small = "min-h-9 px-3 text-[12px]";
const lightSm = `${light} ${small}`;
const darkSm = `${dark} ${small}`;

export function PersonAvatar({ user, size = 40 }: { user: Pick<Person, "displayName" | "username" | "avatarUrl">; size?: number }) {
  const letter = (user.displayName || user.username).slice(0, 1).toUpperCase();
  return user.avatarUrl ? (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={user.avatarUrl} alt="" width={size} height={size} style={{ width: size, height: size }} className="shrink-0 rounded-full object-cover" />
  ) : (
    <span aria-hidden style={{ width: size, height: size, fontSize: Math.round(size * 0.4) }} className="grid shrink-0 place-items-center rounded-full bg-[#22303f] font-bold text-muted">{letter}</span>
  );
}

function useAct() {
  const { toast } = useStore();
  const [busy, setBusy] = useState(false);
  const act = useCallback(
    async <T,>(fn: () => Promise<T>, done?: string): Promise<T | undefined> => {
      setBusy(true);
      try {
        const r = await fn();
        if (done) toast(done, "ok");
        return r;
      } catch (e) {
        toast((e as Error).message, "error");
        return undefined;
      } finally {
        setBusy(false);
        void refreshSocialCounts();
      }
    },
    [toast],
  );
  return { busy, act };
}

/** Follow / Following / Requested. Clicking Following unfollows; clicking Requested cancels the request. */
export function FollowButton({ user, onChange, size = "sm" }: { user: Pick<UserCard, "id" | "username" | "relation" | "isPublic">; onChange?: (r: Relation) => void; size?: "sm" | "md" }) {
  const available = useSocialAvailable();
  const { busy, act } = useAct();
  const [relation, setRelation] = useState(user.relation);
  useEffect(() => setRelation(user.relation), [user.relation]);
  if (!available || relation === "self") return null;
  const set = (r: Relation) => {
    setRelation(r);
    onChange?.(r);
  };
  const cls = (on: boolean) => `${on ? dark : light} ${size === "sm" ? small : ""} min-w-[104px] disabled:cursor-wait disabled:opacity-70`;
  if (relation === "none")
    return (
      <button type="button" disabled={busy} className={cls(false)} aria-label={`Follow @${user.username}`}
        onClick={async () => { const r = await act(() => social.follow(user.id)); if (r) set(r); }}>
        Follow
      </button>
    );
  return (
    <button type="button" disabled={busy} className={cls(true)} aria-pressed="true"
      aria-label={relation === "following" ? `Following @${user.username}. Unfollow` : `Requested to follow @${user.username}. Cancel request`}
      onClick={async () => { if ((await act(() => social.unfollow(user.id))) !== undefined) set("none"); }}>
      {relation === "following" ? "Following" : "Requested"}
    </button>
  );
}

export function PersonRow({ user, children }: { user: Person; children?: ReactNode }) {
  return (
    <li className="flex min-h-14 items-center gap-3 py-1.5">
      <PersonAvatar user={user} />
      <Link href={`/${user.username}`} className="min-w-0 flex-1 rounded-md hover:underline">
        <span className="block truncate font-strong text-[14px] font-bold">{user.displayName}</span>
        <span className="block truncate text-[12px] text-muted">@{user.username}</span>
      </Link>
      {children}
    </li>
  );
}

/** A dialog listing people, with username search and "Show more" paging. */
export function PeopleDialog({ title, load, close, empty, requireQuery, searchLabel = "Search by username" }: {
  title: string; load: (q: string, offset: number) => Promise<UserCard[]>; close: () => void; empty: string; requireQuery?: boolean; searchLabel?: string;
}) {
  const id = useId();
  const [q, setQ] = useState("");
  const [people, setPeople] = useState<UserCard[]>([]);
  const [more, setMore] = useState(false);
  const [state, setState] = useState<"idle" | "loading" | "error">("idle");
  const [error, setError] = useState("");
  const seq = useRef(0);

  const fetchPage = useCallback(async (query: string, offset: number) => {
    const n = ++seq.current;
    if (requireQuery && !query.trim()) {
      setPeople([]);
      setMore(false);
      setState("idle");
      return;
    }
    setState("loading");
    try {
      const page = await load(query, offset);
      if (n !== seq.current) return;
      setPeople((p) => (offset ? [...p, ...page] : page));
      setMore(page.length === PAGE);
      setState("idle");
    } catch (e) {
      if (n !== seq.current) return;
      setError((e as Error).message);
      setState("error");
    }
  }, [load, requireQuery]);

  useEffect(() => {
    const t = window.setTimeout(() => void fetchPage(q, 0), q ? 250 : 0);
    return () => window.clearTimeout(t);
  }, [q, fetchPage]);

  const query = q.trim();
  return (
    <Dialog title={title} close={close}>
      <label htmlFor={`${id}-q`} className="sr-only">{searchLabel}</label>
      <input id={`${id}-q`} type="search" className={field} placeholder={searchLabel} value={q} autoComplete="off" spellCheck={false}
        onChange={(e) => setQ(e.target.value)} />
      <p className="sr-only" aria-live="polite">{state === "loading" ? "Searching" : `${people.length} ${people.length === 1 ? "person" : "people"}`}</p>
      <ul className="mt-3 grid">
        {people.map((p) => (
          <PersonRow key={p.id} user={p}>
            <FollowButton user={p} onChange={(r) => setPeople((list) => list.map((x) => (x.id === p.id ? { ...x, relation: r } : x)))} />
          </PersonRow>
        ))}
      </ul>
      {state === "error" && <p role="alert" className="mt-3 text-sm text-[#f6b4c8]">{error}</p>}
      {state === "idle" && !people.length && (!requireQuery || query) && <p className="mt-3 text-sm text-muted">{empty}</p>}
      {state === "idle" && requireQuery && !query && <p className="mt-3 text-sm text-muted">Type part of a username.</p>}
      {state === "loading" && <p className="mt-3 text-sm text-muted">Loading…</p>}
      {more && state === "idle" && <button type="button" className={`${dark} mt-3`} onClick={() => void fetchPage(q, people.length)}>Show more</button>}
    </Dialog>
  );
}

export function FindPeopleDialog({ close }: { close: () => void }) {
  return <PeopleDialog title="Find people" requireQuery searchLabel="Search by username" empty="No one with that username." load={(q, off) => social.search(q, off)} close={close} />;
}

const dayLabel = (d: string) => new Date(`${d.slice(0, 10)}T12:00:00`).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });

/** Follow requests and companion tags waiting for an answer. */
export function RequestsDialog({ close }: { close: () => void }) {
  const [follows, setFollows] = useState<FollowRequest[] | null>(null);
  const [tags, setTags] = useState<TagRequest[] | null>(null);
  const [error, setError] = useState("");
  const { busy, act } = useAct();
  useEffect(() => {
    social.followRequests().then(setFollows, (e) => setError((e as Error).message));
    social.tagRequests().then(setTags, (e) => setError((e as Error).message));
  }, []);
  const loading = follows === null || tags === null;
  return (
    <Dialog title="Requests" close={close}>
      {error && <p role="alert" className="text-sm text-[#f6b4c8]">{error}</p>}
      {loading && !error && <p className="text-sm text-muted">Loading…</p>}
      {!loading && !follows!.length && !tags!.length && <p className="text-sm text-muted">Nothing waiting for you.</p>}
      {!!follows?.length && (
        <section aria-labelledby="req-follow">
          <h3 id="req-follow" className="mt-1 font-strong text-[12px] font-bold tracking-[.6px] text-ice uppercase">Want to follow you</h3>
          <ul className="mt-1 grid">
            {follows.map((p) => (
              <PersonRow key={p.id} user={p}>
                <div className="flex gap-1.5">
                  <button type="button" disabled={busy} className={lightSm} aria-label={`Accept @${p.username}`}
                    onClick={async () => { if ((await act(() => social.respondFollow(p.id, true), `@${p.username} can now see your diary`)) !== undefined) setFollows((l) => l!.filter((x) => x.id !== p.id)); }}>Accept</button>
                  <button type="button" disabled={busy} className={darkSm} aria-label={`Decline @${p.username}`}
                    onClick={async () => { if ((await act(() => social.respondFollow(p.id, false))) !== undefined) setFollows((l) => l!.filter((x) => x.id !== p.id)); }}>Decline</button>
                </div>
              </PersonRow>
            ))}
          </ul>
        </section>
      )}
      {!!tags?.length && (
        <section aria-labelledby="req-tags" className="mt-4">
          <h3 id="req-tags" className="font-strong text-[12px] font-bold tracking-[.6px] text-ice uppercase">Tagged you at a show</h3>
          <ul className="mt-1 grid gap-1">
            {tags.map((t) => (
              <li key={t.tagId} className="flex items-center gap-3 py-2">
                <PersonAvatar user={t.tagger} />
                <div className="min-w-0 flex-1 text-[13px]">
                  <p><Link href={`/${t.tagger.username}`} className="font-bold hover:underline">@{t.tagger.username}</Link> says you went to</p>
                  <p className="truncate font-strong font-bold">{t.showName}</p>
                  <p className="text-[12px] text-muted">{[dayLabel(t.startDate), t.city].filter(Boolean).join(" · ")}</p>
                </div>
                <div className="flex shrink-0 flex-col gap-1.5 sm:flex-row">
                  <button type="button" disabled={busy} className={lightSm} aria-label={`Accept tag on ${t.showName}`}
                    onClick={async () => { if ((await act(() => social.respondTag(t.tagId, true), "Tag accepted")) !== undefined) setTags((l) => l!.filter((x) => x.tagId !== t.tagId)); }}>Accept</button>
                  <button type="button" disabled={busy} className={darkSm} aria-label={`Decline tag on ${t.showName}`}
                    onClick={async () => { if ((await act(() => social.respondTag(t.tagId, false))) !== undefined) setTags((l) => l!.filter((x) => x.tagId !== t.tagId)); }}>Decline</button>
                </div>
              </li>
            ))}
          </ul>
          <p className="mt-2 text-[12px] text-muted">Accepting only shows you on their entry. Nothing is added to your diary.</p>
        </section>
      )}
    </Dialog>
  );
}

const plural = (n: number, one: string, many: string) => `${n.toLocaleString("en-GB")} ${n === 1 ? one : many}`;

/**
 * The profile's social bar: follower and following counts (each opens a searchable list), Follow,
 * and an options menu (remove follower, block). On your own profile: Find people and Requests.
 */
export function ProfileSocial({ summary, owner, onAccessChange }: { summary: ProfileSummary; owner: boolean; onAccessChange?: () => void }) {
  const available = useSocialAvailable();
  const counts = useSocialCounts();
  const [s, setS] = useState(summary);
  const [open, setOpen] = useState<null | "followers" | "following" | "find" | "requests" | "options">(null);
  const { busy, act } = useAct();
  useEffect(() => setS(summary), [summary]);
  const waiting = counts.follows + counts.tags;
  const canList = s.canView;
  const countBtn = "inline-flex min-h-11 items-center gap-1 rounded-md text-[13px] text-muted hover:text-ink disabled:cursor-default disabled:hover:text-muted";

  return (
    <div className="mt-1 flex flex-wrap items-center gap-x-5 gap-y-2 font-regular">
      <button type="button" className={countBtn} disabled={!canList} onClick={() => setOpen("followers")}>
        <strong className="font-strong font-bold text-ink">{s.followers.toLocaleString("en-GB")}</strong> {s.followers === 1 ? "follower" : "followers"}
      </button>
      <button type="button" className={countBtn} disabled={!canList} onClick={() => setOpen("following")}>
        <strong className="font-strong font-bold text-ink">{s.following.toLocaleString("en-GB")}</strong> following
      </button>
      {!owner && s.followsYou && <span className="rounded-full bg-[#22303f] px-2.5 py-1 text-[11px] text-muted">Follows you</span>}
      <div className="flex flex-wrap items-center gap-2">
        {owner && available && (
          <>
            <button type="button" className={darkSm} onClick={() => setOpen("find")}>Find people</button>
            <button type="button" className={`${waiting ? lightSm : darkSm} gap-1.5`} onClick={() => setOpen("requests")}>
              Requests{waiting > 0 && <span className="rounded-full bg-[#2b2130] px-1.5 text-[11px] text-ice">{waiting}<span className="sr-only"> waiting</span></span>}
            </button>
          </>
        )}
        {!owner && !s.blocked && (
          <FollowButton user={s} size="sm" onChange={(r) => {
            const was = s.relation;
            setS((x) => ({ ...x, relation: r, followers: x.followers + (r === "following" ? 1 : 0) - (was === "following" ? 1 : 0) }));
            // Following or leaving a private profile changes what you may see: load it again.
            if (!s.isPublic && (was === "following" || r === "following")) onAccessChange?.();
          }} />
        )}
        {!owner && available && (
          <button type="button" className={`${toolbar} size-9 text-[18px] text-muted`} aria-label={`More options for @${s.username}`} onClick={() => setOpen("options")}>⋯</button>
        )}
      </div>

      {open === "followers" && <PeopleDialog title={`Followers of @${s.username}`} empty="No followers yet." load={(q, off) => social.list(s.id, "followers", q, off)} close={() => setOpen(null)} />}
      {open === "following" && <PeopleDialog title={`@${s.username} follows`} empty="Not following anyone yet." load={(q, off) => social.list(s.id, "following", q, off)} close={() => setOpen(null)} />}
      {open === "find" && <FindPeopleDialog close={() => setOpen(null)} />}
      {open === "requests" && <RequestsDialog close={() => { setOpen(null); void refreshSocialCounts(); }} />}
      {open === "options" && (
        <Dialog title={`@${s.username}`} close={() => setOpen(null)}>
          <div className="grid gap-2">
            {s.followsYou && (
              <button type="button" disabled={busy} className={dark} onClick={async () => {
                if ((await act(() => social.removeFollower(s.id), `Removed @${s.username} from your followers`)) !== undefined) { setS((x) => ({ ...x, followsYou: false })); setOpen(null); }
              }}>Remove from your followers</button>
            )}
            {s.blocked ? (
              <button type="button" disabled={busy} className={dark} onClick={async () => {
                if ((await act(() => social.unblock(s.id), `Unblocked @${s.username}`)) !== undefined) { setOpen(null); onAccessChange?.(); }
              }}>Unblock @{s.username}</button>
            ) : (
              <button type="button" disabled={busy} className={dark} onClick={async () => {
                if (!confirm(`Block @${s.username}? You’ll stop following each other, they won’t find you in search or see your profile while signed in, and tags between you are removed.`)) return;
                if ((await act(() => social.block(s.id), `Blocked @${s.username}`)) !== undefined) { setOpen(null); onAccessChange?.(); }
              }}>Block @{s.username}</button>
            )}
            <p className="text-[12px] text-muted">They aren’t told when you remove or block them.</p>
          </div>
        </Dialog>
      )}
    </div>
  );
}

/** Shown instead of a private profile's diary to people who aren't approved followers. */
export function LockedProfile({ summary, onAccessChange }: { summary: ProfileSummary; onAccessChange?: () => void }) {
  const available = useSocialAvailable();
  return (
    <div className="mx-auto max-w-[560px] py-6">
      <div className="flex items-center gap-5">
        <PersonAvatar user={summary} size={88} />
        <div className="min-w-0">
          <p className="text-[12px] text-muted">@{summary.username}</p>
          <h1 className="truncate font-heavy text-[28px] leading-tight font-extrabold tracking-[-.04em]">{summary.displayName}</h1>
        </div>
      </div>
      <ProfileSocial summary={summary} owner={false} onAccessChange={onAccessChange} />
      <div className="mt-6 rounded-[18px] bg-panel p-6">
        <h2 className="font-heavy text-[20px] font-extrabold">{summary.blocked ? "You blocked this account" : "This account is private"}</h2>
        <p className="mt-2 text-[14px] text-muted">
          {summary.blocked
            ? "Unblock them from the ⋯ menu to see their profile again."
            : summary.relation === "requested"
              ? "Your request is waiting. Once it’s accepted you’ll see their shows."
              : available
                ? "Follow to ask to see their shows. They’ll need to accept."
                : "Sign in and follow to ask to see their shows."}
        </p>
      </div>
    </div>
  );
}

/** Pick Afterset users by username: a combobox with chips. Used by "Went with" in Log a show and on entries. */
export function PeoplePicker({ value, onChange, label = "Afterset people", exclude = [] }: { value: Person[]; onChange: (v: Person[]) => void; label?: ReactNode; exclude?: string[] }) {
  const id = useId();
  const [q, setQ] = useState("");
  const [results, setResults] = useState<UserCard[]>([]);
  const [active, setActive] = useState(-1);
  const [open, setOpen] = useState(false);
  const [note, setNote] = useState("");
  // Keyed by ids so a new array with the same people doesn't search again.
  const skipKey = [...exclude, ...value.map((v) => v.id)].join(",");
  useEffect(() => {
    const skip = new Set(skipKey.split(",").filter(Boolean));
    const term = q.trim();
    if (!term) {
      setResults([]);
      return;
    }
    let live = true;
    const t = window.setTimeout(() => {
      social.search(term).then(
        (r) => { if (live) { setResults(r.filter((p) => p.relation !== "self" && !skip.has(p.id)).slice(0, 8)); setNote(""); } },
        (e) => live && setNote((e as Error).message),
      );
    }, 220);
    return () => { live = false; window.clearTimeout(t); };
  }, [q, skipKey]);
  const visible = open && results.length > 0;
  const pick = (p: UserCard) => {
    onChange([...value, { id: p.id, username: p.username, displayName: p.displayName, avatarUrl: p.avatarUrl }]);
    setQ("");
    setActive(-1);
  };
  const keys = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "ArrowDown") { e.preventDefault(); setOpen(true); setActive((i) => Math.min(results.length - 1, i + 1)); }
    else if (e.key === "ArrowUp") { e.preventDefault(); setActive((i) => Math.max(-1, i - 1)); }
    else if (e.key === "Enter" && visible) { e.preventDefault(); pick(results[Math.max(0, active)]); }
    else if (e.key === "Escape" && visible) { e.preventDefault(); e.stopPropagation(); setOpen(false); }
  };
  return (
    <div className="relative grid gap-1 text-sm">
      <label htmlFor={`${id}-in`}>{label}</label>
      {value.length > 0 && (
        <ul className="flex flex-wrap gap-2" aria-label="People to tag">
          {value.map((p) => (
            <li key={p.id} className="inline-flex min-h-9 items-center gap-1.5 rounded-full bg-[#22303f] ps-1 pe-1 text-[13px]">
              <PersonAvatar user={p} size={26} />@{p.username}
              <button type="button" className="grid size-8 cursor-pointer place-items-center rounded-full text-[16px] hover:bg-[#2d3d4e]" aria-label={`Remove @${p.username}`}
                onClick={() => onChange(value.filter((x) => x.id !== p.id))}>×</button>
            </li>
          ))}
        </ul>
      )}
      <input id={`${id}-in`} className={field} value={q} placeholder="Search by username" autoComplete="off" spellCheck={false} maxLength={40}
        role="combobox" aria-expanded={visible} aria-controls={`${id}-list`} aria-autocomplete="list" aria-describedby={`${id}-note`}
        aria-activedescendant={visible && active >= 0 ? `${id}-o${active}` : undefined}
        onChange={(e) => { setQ(e.target.value); setOpen(true); setActive(-1); }} onKeyDown={keys}
        onFocus={() => setOpen(true)} onBlur={() => window.setTimeout(() => setOpen(false), 120)} />
      <ul id={`${id}-list`} role="listbox" aria-label="People" hidden={!visible}
        className="absolute top-full right-0 left-0 z-10 mt-1 max-h-[280px] overflow-auto rounded-lg border border-[#2b3a4a] bg-[#121e2b] py-1 shadow-2xl">
        {results.map((p, i) => (
          <li key={p.id} id={`${id}-o${i}`} role="option" aria-selected={i === active} onMouseDown={(e) => e.preventDefault()} onClick={() => pick(p)}
            className={`flex min-h-11 cursor-pointer items-center gap-3 px-3.5 ${i === active ? "bg-[#22303f]" : "hover:bg-[#1a2735]"}`}>
            <PersonAvatar user={p} size={28} />
            <span className="min-w-0 flex-1 truncate">@{p.username} <span className="text-muted">· {p.displayName}</span></span>
          </li>
        ))}
      </ul>
      <p id={`${id}-note`} className="text-[12px] text-muted">{note || "They’ll be asked to confirm. Nothing is added to their diary."}</p>
    </div>
  );
}

/**
 * People on an entry. Everyone who can see the entry sees confirmed companions. The owner also sees
 * pending tags and can tag more people or take a tag back; a tagged person can remove themselves.
 */
export function EntryCompanions({ attendanceId, owner }: { attendanceId: string; owner: boolean }) {
  const available = useSocialAvailable();
  const { lib } = useStore();
  const [list, setList] = useState<Companion[] | null>(null);
  const [adding, setAdding] = useState(false);
  const [picked, setPicked] = useState<Person[]>([]);
  const { busy, act } = useAct();
  // Nothing to fetch without Supabase, or for the demo's own entries (they aren't in the database).
  const skip = !socialReadable || (owner && !available);
  const load = useCallback(() => social.companions([attendanceId]).then(setList, () => setList([])), [attendanceId]);
  useEffect(() => { if (!skip) void load(); }, [load, skip]);
  if (skip || !list || (!list.length && !(owner && available))) return null;
  const me = lib.user.id;
  const accepted = list.filter((c) => c.status === "accepted");
  const pending = list.filter((c) => c.status === "pending");
  return (
    <section aria-labelledby={`comp-${attendanceId}`} className="font-regular">
      <h3 id={`comp-${attendanceId}`} className="font-strong text-[11px] font-bold tracking-[.77px] text-ice uppercase">Went with on Afterset</h3>
      {accepted.length > 0 ? (
        <ul className="mt-2 flex flex-wrap gap-2">
          {accepted.map((c) => (
            <li key={c.tagId} className="inline-flex min-h-10 items-center gap-2 rounded-full bg-[#1a2735] ps-1 pe-3 text-[13px]">
              <PersonAvatar user={c.user} size={30} />
              <Link href={`/${c.user.username}`} className="hover:underline">@{c.user.username}</Link>
              {owner && <button type="button" disabled={busy} className="ms-1 grid size-8 place-items-center rounded-full text-muted hover:bg-[#2d3d4e]" aria-label={`Untag @${c.user.username}`}
                onClick={async () => { if ((await act(() => social.untag(attendanceId, c.user.id))) !== undefined) void load(); }}>×</button>}
              {!owner && c.user.id === me && <button type="button" disabled={busy} className="ms-1 text-[12px] text-muted underline hover:text-ink"
                onClick={async () => { if ((await act(() => social.leaveTag(c.tagId), "You’re no longer tagged")) !== undefined) void load(); }}>Remove me</button>}
            </li>
          ))}
        </ul>
      ) : owner ? <p className="mt-2 text-[13px] text-muted">No one confirmed yet.</p> : null}
      {pending.length > 0 && (owner || pending.some((c) => c.user.id === me)) && (
        <p className="mt-2 text-[12px] text-muted">
          Waiting for {pending.map((c) => `@${c.user.username}`).join(", ")} to confirm.
          {owner && pending.map((c) => (
            <button key={c.tagId} type="button" disabled={busy} className="ms-2 underline hover:text-ink" onClick={async () => { if ((await act(() => social.untag(attendanceId, c.user.id))) !== undefined) void load(); }}>Cancel @{c.user.username}</button>
          ))}
        </p>
      )}
      {owner && available && (adding ? (
        <div className="mt-3 grid max-w-[420px] gap-2">
          <PeoplePicker value={picked} onChange={setPicked} label="Tag people" exclude={list.map((c) => c.user.id)} />
          <div className="flex gap-2">
            <button type="button" disabled={busy || !picked.length} className={lightSm} onClick={async () => {
              const n = await act(() => social.tag(attendanceId, picked.map((p) => p.id)));
              if (n !== undefined) { setPicked([]); setAdding(false); void load(); }
            }}>Send</button>
            <button type="button" className={darkSm} onClick={() => { setAdding(false); setPicked([]); }}>Cancel</button>
          </div>
        </div>
      ) : (
        <button type="button" className={`${darkSm} mt-3`} onClick={() => setAdding(true)}>Tag people</button>
      ))}
    </section>
  );
}

/** Settings → Privacy: the accounts you've blocked, with Unblock. */
export function BlockedAccounts() {
  const available = useSocialAvailable();
  const [list, setList] = useState<UserCard[] | null>(null);
  const { busy, act } = useAct();
  useEffect(() => { if (available) social.blocked().then(setList, () => setList([])); }, [available]);
  if (!available) return null;
  return (
    <section aria-labelledby="blocked-h" className="mt-6 font-regular">
      <h4 id="blocked-h" className="font-strong text-[13px] font-bold">Blocked accounts</h4>
      {list === null ? <p className="mt-2 text-[13px] text-muted">Loading…</p>
        : !list.length ? <p className="mt-2 text-[13px] text-muted">You haven’t blocked anyone. Block someone from the ⋯ menu on their profile.</p>
        : (
          <ul className="mt-1 grid">
            {list.map((p) => (
              <PersonRow key={p.id} user={p}>
                <button type="button" disabled={busy} className={darkSm} onClick={async () => {
                  if ((await act(() => social.unblock(p.id), `Unblocked @${p.username}`)) !== undefined) setList((l) => l!.filter((x) => x.id !== p.id));
                }}>Unblock</button>
              </PersonRow>
            ))}
          </ul>
        )}
    </section>
  );
}

/** A dot on Profile in the navigation while requests are waiting. */
export function RequestsDot() {
  const { follows, tags } = useSocialCounts();
  const n = follows + tags;
  if (!n) return null;
  return (
    <span className="absolute top-2 left-[calc(50%+6px)] size-2.5 rounded-full bg-[#f6b4c8] ring-2 ring-[#131f2b] sm:top-1.5 sm:left-8">
      <span className="sr-only">{plural(n, "request", "requests")} waiting</span>
    </span>
  );
}
