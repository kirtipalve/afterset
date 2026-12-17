/**
 * Wrapped's type system: Unbounded (wide, geometric "extended tech", variable weight) for every
 * display line: 800 for the big numbers and names, 600 for headlines,
 * Instrument Serif (with its italic) only for the photo memories (contact sheet and lookbook),
 * and the app's Manrope for everything that supports them.
 * Loaded here, not in the root layout, so other pages don't download them. next/font adds a
 * size-matched fallback, so text doesn't jump when the font arrives.
 */
import { Instrument_Serif, Michroma, Unbounded } from "next/font/google";

export const wrappedDisplay = Unbounded({ subsets: ["latin"], variable: "--font-wrapped-display", display: "swap" });
export const wrappedSerif = Instrument_Serif({ weight: "400", style: ["normal", "italic"], subsets: ["latin"], variable: "--font-wrapped-serif", display: "swap" });
/** Michroma: only the small spaced-out kickers above a slide ("YOUR 2026 MUSIC DNA"). */
export const wrappedKicker = Michroma({ weight: "400", subsets: ["latin"], variable: "--font-wrapped-kicker", display: "swap" });
export const wrappedFontVars = `${wrappedDisplay.variable} ${wrappedSerif.variable} ${wrappedKicker.variable}`;
