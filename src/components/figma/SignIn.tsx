"use client";

import Link from "next/link";
import { useState } from "react";
import { supabaseConfigured } from "@/lib/providers/supabase";
import { PublicFrame } from "./Frame";
import { dark, light } from "./kit";

/** Google's standard "G" mark, as its sign-in branding asks (the export had a plain letter G here). */
function GoogleLogo() {
  return (
    <svg aria-hidden="true" viewBox="0 0 48 48" className="mr-1 size-[18px] shrink-0">
      <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
      <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
      <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
      <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
    </svg>
  );
}

/** The Figma sign-in card. `signIn` is the app's existing Google flow. */
export default function SignInView({ signIn, tryDemo }: { signIn: () => Promise<void>; tryDemo: () => void }) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const start = async () => {
    setError("");
    setPending(true);
    try {
      await signIn();
    } catch {
      setError("Could not sign in. Please try again.");
      setPending(false);
    }
  };
  return (
    <PublicFrame>
      <main tabIndex={-1} data-node-id="2:17" className="relative mx-auto min-h-[calc(100dvh-80px)] animate-[afterset-enter_180ms_ease-out] px-5 outline-none">
        <section className="mx-auto mt-[clamp(70px,21.8vh,198px)] flex min-h-[278px] w-full max-w-[484px] flex-col items-center rounded-[18px] bg-panel px-6 pt-[61px] pb-8 text-center">
          <h1 className="font-heavy text-[clamp(28px,5vw,37px)] font-extrabold tracking-[-.06em]">Welcome to Afterset.</h1>
          {supabaseConfigured ? <>
            <button type="button" className={`${light} mt-8 font-strong`} onClick={start} disabled={pending}>{pending ? "Connecting…" : <><GoogleLogo />Continue with Google</>}</button>
            {/* The demo: a sample diary in this browser, no account */}
            <div className="mt-6 flex w-full max-w-[300px] items-center gap-3 text-[11px] text-muted" aria-hidden="true"><span className="h-px flex-1 bg-[#f0f5f41f]" />or<span className="h-px flex-1 bg-[#f0f5f41f]" /></div>
            <button type="button" className={`${dark} mt-4`} onClick={tryDemo} disabled={pending} aria-describedby="afterset-demo-note">Try the demo</button>
            <p id="afterset-demo-note" className="mt-2 max-w-[320px] text-[12px] text-muted">Explore a sample diary. Nothing is saved to an account.</p>
          </> : <>
            <button type="button" className={`${light} mt-8 font-strong`} onClick={tryDemo} aria-describedby="afterset-demo-note">Try the demo</button>
            <p id="afterset-demo-note" className="mt-3 max-w-[340px] text-[12px] text-muted">Sign-in isn’t connected on this site, so this opens a sample diary saved in this browser.</p>
          </>}
          {error && <p role="alert" className="mt-2 text-sm text-[#f6dde9]">{error}</p>}
        </section>
        <Link href="/" className="fixed bottom-[5vh] left-[clamp(20px,4.1vw,59px)] inline-flex min-h-11 cursor-pointer items-center font-strong text-[13px] font-bold hover:underline max-sm:static max-sm:mt-5">← &nbsp;Back</Link>
      </main>
    </PublicFrame>
  );
}
