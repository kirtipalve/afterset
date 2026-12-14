"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { Loading } from "@/components/Shell";
import Home from "@/components/figma/Home";
import Landing from "@/components/figma/Landing";
import { useStore } from "@/lib/store";

export default function Root() {
  const { ready, signedIn, lib } = useStore();
  const router = useRouter();
  const needsWelcome = ready && signedIn && !lib.user.onboarded;
  useEffect(() => {
    if (needsWelcome) router.replace("/welcome");
  }, [needsWelcome, router]);
  if (!ready || needsWelcome) return <Loading />;
  return signedIn ? <Home /> : <Landing />;
}
