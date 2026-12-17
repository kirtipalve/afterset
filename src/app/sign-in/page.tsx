"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect } from "react";
import SignInView from "@/components/figma/SignIn";
import { Loading } from "@/components/Shell";
import { useStore } from "@/lib/store";

function SignIn() {
  const { ready, signedIn, signIn, signInWithGoogleToken, tryDemo, lib } = useStore();
  const router = useRouter();
  const next = useSearchParams().get("next");
  const dest = next && next.startsWith("/") && !next.startsWith("//") ? next : "/";

  useEffect(() => {
    if (ready && signedIn) router.replace(lib.user.onboarded ? dest : "/welcome");
  }, [ready, signedIn, router, dest, lib.user.onboarded]);

  if (!ready || signedIn) return <Loading />;
  return <SignInView signIn={signIn} signInWithToken={signInWithGoogleToken} tryDemo={tryDemo} />;
}

export default function Page() {
  return (
    <Suspense fallback={<Loading />}>
      <SignIn />
    </Suspense>
  );
}
