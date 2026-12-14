"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { Loading } from "@/components/Shell";
import { Logo } from "@/components/ui";
import { supabaseConfigured } from "@/lib/providers/supabase";
import { useStore } from "@/lib/store";

function GoogleMark() {
  return (
    <svg width="17" height="17" viewBox="0 0 18 18" aria-hidden="true">
      <path fill="#4285F4" d="M17.6 9.2c0-.6-.1-1.2-.2-1.7H9v3.2h4.8a4 4 0 0 1-1.8 2.7v2.1h2.8c1.7-1.5 2.8-3.8 2.8-6.3Z" />
      <path fill="#34A853" d="M9 18c2.4 0 4.5-.8 5.9-2.2l-2.8-2.2c-.8.5-1.8.8-3.1.8-2.3 0-4.3-1.6-5-3.7H1.1v2.2A9 9 0 0 0 9 18Z" />
      <path fill="#FBBC05" d="M4 10.7a5.4 5.4 0 0 1 0-3.4V5.1H1.1A9 9 0 0 0 1.1 13Z" />
      <path fill="#EA4335" d="M9 3.6c1.3 0 2.5.4 3.4 1.3L15 2.3A8.8 8.8 0 0 0 1.1 5.1L4 7.3c.7-2.1 2.7-3.7 5-3.7Z" />
    </svg>
  );
}

function SignIn() {
  const { ready, signedIn, signIn, lib } = useStore();
  const router = useRouter();
  const next = useSearchParams().get("next");
  const [busy, setBusy] = useState(false);
  const dest = next && next.startsWith("/") && !next.startsWith("//") ? next : "/";

  useEffect(() => {
    if (ready && signedIn) router.replace(lib.user.onboarded ? dest : "/welcome");
  }, [ready, signedIn, router, dest, lib.user.onboarded]);

  if (!ready || signedIn) return <Loading />;
  return (
    <div className="auth-page">
      <div className="auth-logo">
        <Logo />
      </div>
      <div className="auth-card">
        <div className="auth-title">
          <span>AFTERSET</span>
          <h1>Sign in or create an account</h1>
          <p>Keep the nights you’ll want to remember. One button does both.</p>
        </div>
        <button
          type="button"
          className="google-button"
          disabled={busy}
          onClick={async () => {
            setBusy(true);
            await signIn();
          }}
        >
          <GoogleMark />
          {busy ? "Opening Google…" : "Continue with Google"}
        </button>
        {!supabaseConfigured && <p className="auth-note">Local mode: Supabase isn’t connected yet, so this signs you in on this browser and keeps your diary here.</p>}
      </div>
      <p className="auth-legal">By continuing, you agree to our Terms and Privacy Policy.</p>
    </div>
  );
}

export default function Page() {
  return (
    <Suspense fallback={<Loading />}>
      <SignIn />
    </Suspense>
  );
}
