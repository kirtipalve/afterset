"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import type { ReactNode } from "react";
import type { Library } from "@/lib/types";
import { Loading, NotFoundBlock, Screen, useProfile } from "./Shell";

const DIARY_TAB: Record<string, string> = { Lists: "lists", "Want to see": "want-to-see", Reviews: "" };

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
      {/* Lists, reviews and want-to-see live under Diary in the navigation; link back to it */}
      {tab && DIARY_TAB[tab] !== undefined && (
        <div className="profile-crumb">
          <Link href={`/${u}/diary${DIARY_TAB[tab] ? `?tab=${DIARY_TAB[tab]}` : ""}`}>← Diary</Link>
        </div>
      )}
      {children({ lib, owner, u })}
    </Screen>
  );
}
