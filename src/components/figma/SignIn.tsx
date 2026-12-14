"use client";

import Link from "next/link";
import { useState } from "react";
import { supabaseConfigured } from "@/lib/providers/supabase";
import { PublicFrame } from "./Frame";
import { light } from "./kit";

/** The Figma sign-in card. `signIn` is the app's existing Google flow. */
export default function SignInView({ signIn }: { signIn: () => Promise<void> }) {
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
          <button type="button" className={`${light} mt-8 font-strong`} onClick={start} disabled={pending} aria-describedby={supabaseConfigured ? undefined : "afterset-local-note"}>{pending ? "Connecting…" : "G   Continue with Google"}</button>
          {!supabaseConfigured && <p id="afterset-local-note" className="mt-3 max-w-[340px] text-[12px] text-muted">Local mode: Supabase isn’t connected, so this signs you in on this browser only.</p>}
          {error && <p role="alert" className="mt-2 text-sm text-[#f6dde9]">{error}</p>}
        </section>
        <Link href="/" className="fixed bottom-[5vh] left-[clamp(20px,4.1vw,59px)] inline-flex min-h-11 cursor-pointer items-center font-strong text-[13px] font-bold hover:underline max-sm:static max-sm:mt-5">← &nbsp;Back</Link>
      </main>
    </PublicFrame>
  );
}
