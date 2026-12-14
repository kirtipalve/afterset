"use client";

import { usePathname } from "next/navigation";
import { useRef } from "react";
import { useAmbientSound } from "@/components/AmbientSound";
import { useStore } from "@/lib/store";

/** Pages with the ambient soundtrack: Landing and the sign-in steps after it. Home has no
 *  sound control in the approved Figma frame, so the soundtrack fades out there. */
const SOUND_PAGES = ["/", "/sign-in", "/welcome"];

/**
 * One soundtrack for the whole app, mounted in the root layout so it keeps playing between
 * pages. A small fixed switch (speaker icon + toggle) stays on screen while you scroll.
 */
export default function AmbientPlayer() {
  const path = usePathname();
  const { signedIn, ready } = useStore();
  // "/" is Landing when signed out and Home when signed in
  const active = SOUND_PAGES.includes(path) && !(path === "/" && (!ready || signedIn));
  const ref = useRef<HTMLButtonElement>(null);
  const { element, on, playing, blocked, error, toggle } = useAmbientSound(active, ref);
  const label = error ? "Ambient sound unavailable" : blocked && on ? "Ambient sound, starts when you tap" : "Ambient sound";
  return (
    <>
      {element}
      {active && (
        <button ref={ref} type="button" role="switch" aria-checked={on} aria-label={label} title={label} onClick={toggle}
          className={`group fixed z-30 inline-flex h-9 cursor-pointer items-center gap-2 rounded-full border border-[#49404d] bg-[#181f2acc] px-2.5 text-muted backdrop-blur-md transition-colors hover:text-ink ${path === "/sign-in" ? "bottom-5 left-5 sm:left-auto sm:right-[clamp(20px,4.15vw,60px)]" : "bottom-5 left-5 sm:left-[clamp(20px,4.15vw,60px)]"}`}>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className={on && playing ? "text-ice" : ""}>
            <path d="M4 9.5h3.5L12 6v12l-4.5-3.5H4z" />
            {on ? <path d="M15.5 9.5q2 2.5 0 5M18.5 7q4.5 5 0 10" /> : <path d="m16 10 4 4m0-4-4 4" />}
          </svg>
          <span aria-hidden="true" className={`relative h-4 w-7 rounded-full transition-colors duration-200 ${on ? "bg-ice" : "bg-[#49404d]"}`}>
            <span className={`absolute top-0.5 left-0.5 size-3 rounded-full transition-transform duration-200 ${on ? "translate-x-3 bg-[#101924]" : "translate-x-0 bg-muted"}`} />
          </span>
        </button>
      )}
    </>
  );
}
