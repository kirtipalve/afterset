"use client";

import Link from "next/link";
import type { CSSProperties } from "react";
import { PublicFrame } from "./Frame";
import { Image, light } from "./kit";

/**
 * The landing composition's decorative archive, exactly as exported: stock concert
 * photographs with typographic titles. It is marketing art, not diary data.
 */
const archive = [
  ["JAMIE XX", "5c97a04b06bfed8e.png", "#e6f3a8", 29, 15, false],
  ["GLASTONBURY", "30001d658c38f407.png", "#f9d594", 23, 2, true],
  ["FRED AGAIN..", "87d29ebc1bd86e2c.png", "#fae5ce", 23, 24, false],
  ["EUSEXUA", "49de39af1b071106.png", "#fed8ee", 29, 0, false],
  ["DEKMANTEL", "72521bc7742102fb.png", "#d9d6fc", 29, 13, true],
  ["FLOATING POINTS", "21bcb11f961ed18b.png", "#dbffd9", 19, 27, false],
] as const;

function Archive() {
  return (
    <section aria-label="The live archive" className="mx-auto mt-[clamp(44px,5.7vw,82px)] grid w-full max-w-[1308px] grid-cols-2 gap-4 [container-type:inline-size] min-[500px]:grid-cols-3 lg:grid-cols-6 lg:gap-[1.45%]">
      {archive.map(([title, image, color, fontSize, offset, festival], i) => <figure key={title}
        className="group relative aspect-[202/254] overflow-hidden rounded-lg bg-panel lg:mt-(--offset)"
        style={{ "--offset": `${offset}px`, "--poster-size": `${fontSize / 13.08}cqw`, color } as CSSProperties}>
        <Image file={image} fallback="Artwork unavailable" eager className="absolute inset-0 size-full object-cover transition-transform duration-180 ease-out group-hover:-translate-y-[.42%] group-hover:scale-[1.02083]" />
        <div aria-hidden="true" className="absolute inset-0 bg-linear-to-b from-[#1413160a] to-[#141316d1]" />
        <figcaption className="absolute inset-x-[6.4%] inset-y-[5%] flex flex-col justify-between font-strong font-bold">
          <span className="text-[9px] tracking-[1.08px] whitespace-pre">{`LIVE ARCHIVE   /   0${i + 1}`}</span>
          <span><strong className="block font-heavy text-[clamp(13px,var(--poster-size),29px)] leading-none font-extrabold">{title}</strong>
            <span className="mt-0.5 block text-[8px] tracking-[.8px]">{festival ? "FESTIVAL EDITION" : "AFTERSET LIVE SERIES"}</span></span>
        </figcaption>
      </figure>)}
    </section>
  );
}

export default function Landing() {
  return (
    <PublicFrame signInLink>
      <main tabIndex={-1} data-node-id="2:15" className="relative mx-auto flex min-h-[calc(100dvh-80px)] max-w-[1600px] animate-[afterset-enter_180ms_ease-out] flex-col px-[clamp(20px,4.15vw,60px)] outline-none">
        <div className="mt-[clamp(44px,5.4vw,78px)] text-center">
          <p className="font-strong text-[11px] font-bold tracking-[1.32px] text-ice">YOUR LIVE MUSIC DIARY</p>
          <h1 className="mt-2.5 font-heavy text-[clamp(35px,5.07vw,73px)] leading-[1.2] font-extrabold tracking-[-.06em] sm:mt-3.5">Life sounds better live.</h1>
          <Link href="/sign-in" className={`${light} mt-5 font-strong tracking-[-.13px]`}>Get started &nbsp;→</Link>
        </div>
        <Archive />
        <footer className="mt-auto flex items-center justify-between gap-3 pt-8 pb-[clamp(24px,3.4vw,48px)]">
          {/* The sound switch is fixed in this corner (AmbientPlayer in the root layout) */}
          <span className="ml-auto text-right font-strong text-[10px] font-bold tracking-[1px] text-muted">01 / THE LIVE ARCHIVE</span>
        </footer>
      </main>
    </PublicFrame>
  );
}
