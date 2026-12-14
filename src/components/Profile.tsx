"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import type { ReactNode } from "react";
import type { Library } from "@/lib/types";
import { Loading, NotFoundBlock, Screen, profileTabs, useProfile } from "./Shell";
import { Tabs } from "./ui";
import { cn } from "@/lib/util";

/** Resolves /[username] and renders the page for that library, or a 404. */
export function ProfilePage({ tab, children }: { tab?: string; children: (ctx: { lib: Library; owner: boolean; u: string }) => ReactNode }) {
  const { username } = useParams<{ username: string }>();
  const { lib, owner, status } = useProfile(username);
  if (status === "loading") return <Loading />;
  if (!lib)
    return (
      <Screen>
        <NotFoundBlock title="No one here by that name." body="Check the link, or the profile may be private." />
      </Screen>
    );
  const u = lib.user.username;
  return (
    <Screen>
      {/* On your own pages the left bar already holds these tabs, so they show on mobile only. */}
      <div className={cn(owner && "own-profile-tabs")}>
        {tab && tab !== "Profile" && (
          <div className="profile-crumb">
            <Link href={`/${u}`}>{lib.user.displayName}</Link>
          </div>
        )}
        {tab && tab !== "Profile" && <Tabs items={profileTabs(u)} active={tab} />}
      </div>
      {children({ lib, owner, u })}
    </Screen>
  );
}
