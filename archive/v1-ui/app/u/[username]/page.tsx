"use client";

import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { ProfileView } from "@/components/ProfileView";
import { Btn, Empty } from "@/components/ui";
import { loadPublicProfile, supabaseConfigured } from "@/lib/providers/supabase";
import { useStore } from "@/lib/store";
import type { Library } from "@/lib/types";

export default function ProfilePage() {
  const { username } = useParams<{ username: string }>();
  const { lib, ready } = useStore();
  const own = decodeURIComponent(username).toLowerCase() === lib.user.username.toLowerCase();
  const [other, setOther] = useState<Library | null | "loading">(own ? null : "loading");

  useEffect(() => {
    if (own || !ready) return;
    if (!supabaseConfigured) return setOther(null);
    loadPublicProfile(username).then(setOther).catch(() => setOther(null));
  }, [own, ready, username]);

  if (own) return <ProfileView lib={lib} isOwner />;
  if (!ready || other === "loading") return <div className="mx-auto max-w-6xl px-6 py-24 font-mono text-sm uppercase tracking-widest text-ink-300">Tuning in…</div>;
  if (other) return <ProfileView lib={other} isOwner={false} />;
  return (
    <div className="mx-auto max-w-3xl px-4 py-16 sm:px-6">
      <h1 className="font-display text-huge font-extrabold">@{username}</h1>
      <div className="mt-8">
        <Empty
          title="Nobody here (yet)."
          body={supabaseConfigured ? "This profile doesn't exist or is private." : "In demo mode only your own profile lives in this browser. Connect Supabase to visit other people's profiles."}
          action={<Btn href={`/u/${lib.user.username}`}>Go to my profile</Btn>}
        />
      </div>
    </div>
  );
}
