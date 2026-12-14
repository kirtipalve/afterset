"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { social, socialReadable, type ProfileSummary } from "@/lib/social";
import { useStore } from "@/lib/store";
import type { Library } from "@/lib/types";
import { LockedProfile } from "./figma/Social";
import { Loading, NotFoundBlock, Screen, useProfile } from "./Shell";

const DIARY_TAB: Record<string, string> = { Lists: "lists", "Want to see": "want-to-see", Reviews: "" };

/**
 * Follower counts and follow state for a profile, from the database. Null in the demo and local
 * mode (no accounts), and for usernames that don't exist or blocked you.
 */
export function useProfileSummary(username: string) {
  const { ready, mode, lib } = useStore();
  const name = decodeURIComponent(username).toLowerCase();
  // The demo's own diary isn't an account: never look its username up in the database.
  const skip = !socialReadable || (mode !== "cloud" && name === lib.user.username.toLowerCase());
  const [state, setState] = useState<{ name: string; summary: ProfileSummary | null } | null>(null);
  useEffect(() => {
    if (!ready || skip) return;
    let live = true;
    social.summary(name).then(
      (summary) => live && setState({ name, summary }),
      () => live && setState({ name, summary: null }),
    );
    return () => {
      live = false;
    };
  }, [ready, skip, name]);
  if (skip) return { summary: null, loading: false };
  return { summary: state?.name === name ? state.summary : null, loading: !state || state.name !== name };
}

const reload = () => window.location.reload();

/** Resolves /[username] and renders the page for that library, a private profile's locked view, or a 404. */
export function ProfilePage({ tab, children }: { tab?: string; children: (ctx: { lib: Library; owner: boolean; u: string; summary: ProfileSummary | null; onAccessChange: () => void }) => ReactNode }) {
  const { username } = useParams<{ username: string }>();
  const { lib, owner, status } = useProfile(username);
  const { summary, loading } = useProfileSummary(username);
  if (status === "loading" || (!lib && loading)) return <Loading />;
  if (!lib && summary && !summary.canView)
    return (
      <Screen>
        <LockedProfile summary={summary} onAccessChange={reload} />
      </Screen>
    );
  if (!lib)
    return (
      <Screen>
        <NotFoundBlock title="No one here by that name." body="Check the link, or the profile may be private." />
      </Screen>
    );
  const u = lib.user.username;
  return (
    <Screen>
      {/* Lists, reviews and want-to-see live under Diary in the navigation; link back to it */}
      {tab && DIARY_TAB[tab] !== undefined && (
        <div className="profile-crumb">
          <Link href={`/${u}/diary${DIARY_TAB[tab] ? `?tab=${DIARY_TAB[tab]}` : ""}`}>← Diary</Link>
        </div>
      )}
      {children({ lib, owner, u, summary, onAccessChange: reload })}
    </Screen>
  );
}
