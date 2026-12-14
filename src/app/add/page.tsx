"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { Suspense } from "react";
import { RequireSignIn } from "@/components/Shell";
import Home from "@/components/figma/Home";

/**
 * /add opens Log a show over Home, as in the Figma design, so links and bookmarks to it keep working.
 * /add?event=<id> starts from that event (the show page's "log this" button).
 */
export default function Page() {
  return (
    <RequireSignIn>
      <Suspense>
        <AddShow />
      </Suspense>
    </RequireSignIn>
  );
}

function AddShow() {
  const router = useRouter();
  const params = useSearchParams();
  return <Home logging logEventId={params.get("event")} onLogClose={() => router.replace("/")} />;
}
