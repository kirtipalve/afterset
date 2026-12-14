"use client";

/**
 * Following, blocking, username search and companion tags. Every call goes to a Supabase function
 * (supabase/migrations/20261215_social.sql), which enforces the rules: privacy, blocks, ownership,
 * duplicates. Nothing here is trusted for security.
 *
 * Social features need an account. The demo and local mode have none, so `socialAvailable` is false
 * there and the UI hides these features.
 */
import { useEffect, useSyncExternalStore } from "react";
import { getSupabase, supabaseConfigured } from "./providers/supabase";
import { useStore } from "./store";

export type Relation = "self" | "following" | "requested" | "none";

export interface UserCard {
  id: string;
  username: string;
  displayName: string;
  avatarUrl?: string;
  isPublic: boolean;
  relation: Relation;
  followsYou: boolean;
}

export interface ProfileSummary extends UserCard {
  bio?: string;
  canView: boolean;
  followers: number;
  following: number;
  /** You blocked them. */
  blocked: boolean;
}

export interface FollowRequest extends UserCard {
  requestedAt: string;
}

export interface TagRequest {
  tagId: string;
  attendanceId: string;
  taggedAt: string;
  tagger: Pick<UserCard, "id" | "username" | "displayName" | "avatarUrl">;
  showName: string;
  startDate: string;
  endDate?: string;
  city?: string;
}

export interface Companion {
  tagId: string;
  attendanceId: string;
  status: "pending" | "accepted";
  user: Pick<UserCard, "id" | "username" | "displayName" | "avatarUrl">;
}

export const PAGE = 30;

type Row = Record<string, unknown>;

const card = (r: Row): UserCard => ({
  id: r.id as string,
  username: r.username as string,
  displayName: (r.display_name as string) || (r.username as string),
  avatarUrl: (r.avatar_url as string) ?? undefined,
  isPublic: r.is_public as boolean,
  relation: (r.relation as Relation) ?? "none",
  followsYou: !!r.follows_you,
});

async function rpc<T = Row[]>(fn: string, args: Record<string, unknown> = {}): Promise<T> {
  const sb = getSupabase();
  if (!sb) throw new Error("Sign in with Google to use this.");
  const { data, error } = await sb.rpc(fn, args);
  if (error) {
    // Messages raised by our functions are written for people; anything else gets a generic line.
    const own = /^(You|That|This|Sign in|Unknown)/.test(error.message);
    throw new Error(own ? error.message : "Something went wrong. Try again.");
  }
  return data as T;
}

export const social = {
  async summary(username: string): Promise<ProfileSummary | null> {
    const r = (await rpc("profile_summary", { uname: username }))[0];
    if (!r) return null;
    return { ...card(r), bio: (r.bio as string) ?? undefined, canView: !!r.can_view, followers: r.followers as number, following: r.following as number, blocked: !!r.blocked };
  },
  async search(q: string, offset = 0): Promise<UserCard[]> {
    return (await rpc("search_users", { q, lim: PAGE, off: offset })).map(card);
  },
  async list(userId: string, which: "followers" | "following", q = "", offset = 0): Promise<UserCard[]> {
    return (await rpc("list_follows", { target: userId, which, q, lim: PAGE, off: offset })).map(card);
  },
  /** Returns the new relation: following (public account) or requested (private). */
  async follow(userId: string): Promise<Relation> {
    const status = await rpc<string>("follow_user", { target: userId });
    return status === "accepted" ? "following" : "requested";
  },
  unfollow: (userId: string) => rpc<void>("unfollow_user", { target: userId }),
  respondFollow: (userId: string, accept: boolean) => rpc<void>("respond_follow_request", { requester: userId, accept }),
  removeFollower: (userId: string) => rpc<void>("remove_follower", { follower: userId }),
  block: (userId: string) => rpc<void>("block_user", { target: userId }),
  unblock: (userId: string) => rpc<void>("unblock_user", { target: userId }),
  async blocked(): Promise<UserCard[]> {
    return (await rpc("blocked_users")).map(card);
  },
  async followRequests(): Promise<FollowRequest[]> {
    return (await rpc("follow_requests", { lim: 100, off: 0 })).map((r) => ({ ...card(r), requestedAt: r.requested_at as string }));
  },
  async tagRequests(): Promise<TagRequest[]> {
    return (await rpc("companion_requests", { lim: 100, off: 0 })).map((r) => ({
      tagId: r.tag_id as string,
      attendanceId: r.attendance_id as string,
      taggedAt: r.tagged_at as string,
      tagger: { id: r.tagger_id as string, username: r.tagger_username as string, displayName: (r.tagger_display_name as string) || (r.tagger_username as string), avatarUrl: (r.tagger_avatar_url as string) ?? undefined },
      showName: r.show_name as string,
      startDate: r.start_date as string,
      endDate: (r.end_date as string) ?? undefined,
      city: (r.city as string) ?? undefined,
    }));
  },
  tag: (attendanceId: string, userIds: string[]) => rpc<number>("tag_companions", { aid: attendanceId, users: userIds }),
  untag: (attendanceId: string, userId: string) => rpc<void>("untag_companion", { aid: attendanceId, tagged: userId }),
  respondTag: (tagId: string, accept: boolean) => rpc<void>("respond_companion_tag", { tag: tagId, accept }),
  leaveTag: (tagId: string) => rpc<void>("leave_companion_tag", { tag: tagId }),
  async companions(attendanceIds: string[]): Promise<Companion[]> {
    if (!attendanceIds.length) return [];
    return (await rpc("attendance_companions", { aids: attendanceIds.slice(0, 200) })).map((r) => ({
      tagId: r.tag_id as string,
      attendanceId: r.attendance_id as string,
      status: r.status as Companion["status"],
      user: { id: r.user_id as string, username: r.username as string, displayName: (r.display_name as string) || (r.username as string), avatarUrl: (r.avatar_url as string) ?? undefined },
    }));
  },
};

/** True when the person is signed in with an account (not the demo), so social features can be used. */
export function useSocialAvailable(): boolean {
  const { mode, signedIn } = useStore();
  return supabaseConfigured && signedIn && mode === "cloud";
}

/** Social features that work without signing in: reading public profiles, follower lists and companions. */
export const socialReadable = supabaseConfigured;

// Pending requests, for the badge on Profile. Shared by every component that shows it.
let counts = { follows: 0, tags: 0 };
const listeners = new Set<() => void>();
let inflight: Promise<void> | null = null;

export function refreshSocialCounts(): Promise<void> {
  if (inflight) return inflight;
  inflight = rpc("social_counts")
    .then((rows) => {
      const r = rows[0] ?? {};
      const next = { follows: (r.follow_requests as number) ?? 0, tags: (r.companion_requests as number) ?? 0 };
      if (next.follows !== counts.follows || next.tags !== counts.tags) {
        counts = next;
        listeners.forEach((l) => l());
      }
    })
    .catch(() => undefined)
    .finally(() => {
      inflight = null;
    });
  return inflight;
}

/** Requests waiting for you (follow requests and tags). Refreshes on mount and when the tab regains focus. */
export function useSocialCounts() {
  const available = useSocialAvailable();
  const value = useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => counts,
    () => counts,
  );
  useEffect(() => {
    if (!available) return;
    void refreshSocialCounts();
    const onFocus = () => document.visibilityState === "visible" && void refreshSocialCounts();
    document.addEventListener("visibilitychange", onFocus);
    return () => document.removeEventListener("visibilitychange", onFocus);
  }, [available]);
  return available ? value : { follows: 0, tags: 0 };
}
