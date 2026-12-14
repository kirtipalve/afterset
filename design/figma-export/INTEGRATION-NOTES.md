# Figma export integration notes

This folder holds a reference copy of the approved Figma Make export: `src/App.tsx`, its CSS and `AFTERSET-INTEGRATION.md`. It is not built. The live code is in `src/components/figma/`, and the exported images are in `public/assets/`.

## Toolchain

- **Tailwind:** v4.1.18 through `@tailwindcss/postcss`.
  - It is pinned because 4.2 and later need Node 20 or newer, and this project runs Node 18.
  - It generates classes only from `src/components/figma` (`@source` in `globals.css`), so the old class names cannot clash with Tailwind ones.
- **Legacy CSS:** sits in a lower `@layer legacy` and can never override the Figma utilities.
- **Fonts:** the export loads Manrope from Figma's font CDN. The app self-hosts the same font through `next/font`.

## Screen mapping

| Figma export | App route | Component |
|---|---|---|
| Landing (`2:15`) | `/` when signed out | `figma/Landing.tsx` |
| Sign in (`2:17`) | `/sign-in` | `figma/SignIn.tsx` (existing Google/Supabase flow) |
| Home (`2:21`, arrival `34:1166`) | `/` when signed in | `figma/Home.tsx` |
| Diary grid / timeline (`2:23`), calendar (`2:49`) | `/[username]/diary` | `figma/Diary.tsx` |
| Navigation rail and bottom bar | every signed-in page | `figma/Frame.tsx` |
| Show dialog, log dialog, stats, profile, settings | *not designed: the export calls these "functional preview states"* | existing pages kept, inside the Figma frame |

## Data mapping (`figma/adapt.ts`)

- **Show:** comes from `Entry`. Festivals are named after the festival; other shows after the headliner you saw.
- **Dates:** multi-day events get a date range like `24–28 Jun`.
- **Artwork:** your chosen cover, then the event poster, then the artist photo, then an uploaded photo. Nothing is invented.
- **Favourite:** a show you liked (heart) or pinned to your profile.
- **Status:** planned shows count as `going`.
- **Home numbers:** the totals come from `computeStats`, the same as the Stats page.
- **Insight cards:**
  - On this day: from your diary.
  - Still going?: past planned shows first (this confirms attendance), then the next upcoming show.
  - Milestone: from your total.
- **Diary filters:** kept in the URL, so `?tag=` links still work.
  - Added to the export's filter dialog: Type, Tag and Sort, from the old Diary.

## Known gaps

- **Ambient sound:** the toggle plays `/audio/ambient.mp3`, which is not in the repo yet. Until it is added, pressing it shows "Audio is unavailable."
- **No artwork:** shows without artwork show a plain panel. In grids, the title is shown where the export showed "Artwork unavailable".
- **Not in the export:** the show page, logging (`/add`), stats, profile, settings, search and onboarding (`/welcome`). They keep their existing layout, restyled to the Figma colours and font.
- **Navigation:** the bar has no Search entry. On phones it has no Settings entry, as in the export.
- **Phone Diary toolbar:** it now wraps onto its own line under 640px. The export overflowed sideways by 97px at 390px wide.
- **Half stars:** shown as `½`. The export only had whole stars.
- **Sound on Home:** placed at the end of Home. The export has no Home sound control, so this placement was a judgement call.
- **Landing archive:** shows the export's stock concert photos and artist names unchanged. It is decorative.
