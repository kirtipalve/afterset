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
| Show dialog, log dialog, profile, settings | *not designed: the export calls these "functional preview states"* | existing pages kept, inside the Figma frame |
| Stats | *placeholder only* | designed in the Figma language (see “Stats” below) |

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

## Navigation

- **Sidebar:** Home, Diary, Stats, Settings and Profile, in the export's arrangement: Settings and Profile are pinned to the bottom. Phones show no Settings, as in the export. It is still reachable through Profile → Edit profile.
- **No longer in the navigation:** Search, Log a show and the old profile tabs (Reviews, Lists, Want to see). Every route still works:
  - **Lists:** Diary → Lists → "Manage lists" (`/[username]/lists`), and Profile → Lists.
  - **Want to see:** Diary → Want to see → "Artists you want to see" (`/[username]/want-to-see`).
  - **Reviews:** Profile → Recent reviews → All reviews (`/[username]/reviews`).
  - Each of these pages links back to its Diary tab.
- **Diary tabs:** can be linked to with `?tab=favourites|lists|want-to-see`.
- **Logging:** Log a show on Home, Diary and Stats opens the export's "Log a show" dialog in place, as in the export. `/add` opens the same dialog over Home.
- **Stats:** Music DNA (the default), By the Numbers, and Wrapped (`?section=numbers|wrapped`). Wrapped always covers one year; `&play=YEAR` opens its full-screen recap.
- **Profile:** personal information, music identity, highlights (the pinned four), recent shows with Open diary, reviews and lists.
- **Settings:**
  - Account: profile details, sign-in, delete account.
  - Privacy: public profile, data export.
  - Preferences: import and the sample diary.
  - Old `?tab=Profile|Account|Privacy|Import|Export|Delete account` links still open the right group.

## Ambient sound

- **The loop:** `public/audio/ambient.mp3` is a 72-second cut (57:00–58:12) from the full mix: a breakdown with no kick, easing into a softer groove. It has a 2.5 s fade-in and a 3 s fade-out so it loops cleanly. 128 kbps, 1.1 MB.
- **The full mix (93 MB):** kept locally in `audio-source/`, which git ignores.

## Known gaps

- **Interim artwork:** shows without real artwork borrow the Figma frame photographs, with their title colours (`src/lib/placeholderArt.ts`; set `USE_FIGMA_PLACEHOLDER_ART` to false to turn this off). Real covers, posters and photos always take precedence.
- **Log a show:** this follows the export's `LogForm`: its Dialog, fields, Status and Rating selects, and "Save show" button, in the same order. These are additions to it:
  - Artist suggestions (your artists, then Spotify).
  - An "It was a festival" checkbox, which brings up "Artists you saw (optional)" and a last day.
  - A collapsed "More details (optional)" for review, favourite song and moment, who you went with, ticket and photos.
  - Half-star ratings.
  - "Want to see" is not a status. Use Diary → Want to see for artists.
- **Not in the export:** the show page, stats, profile, settings, search and onboarding (`/welcome`). They keep their existing layout, restyled to the Figma colours and font. Stats has no Figma frames and was designed separately (below).
- **Phone Diary toolbar:** it now wraps onto its own line under 640px. The export overflowed sideways by 97px at 390px wide.
- **Half stars:** shown as `½`. The export only had whole stars.
- **Sound control:** a small speaker icon with a switch, fixed in the bottom-left corner on Landing, Sign-in and Welcome (`figma/AmbientPlayer.tsx`, mounted once in the root layout). Sound is on by default and the choice is remembered. Browsers block sound until the first click, tap or key press, so playback starts then. Music keeps playing between those pages and fades out everywhere else, Home included: the approved Home frame has no sound control, and audio must not play without one. The export used a "♪ Sound off" button in the Landing footer.
- **Landing archive:** shows the export's concert photos and artist names unchanged. The owner has confirmed the rights to the photos.

## Stats (designed without Figma frames)

The export has only a Stats placeholder, so Stats was designed in the export's language: same frame, column, Manrope, tabs and night/panel/ice palette. Colour comes from the Figma aura blues and teals and the pastel title colours of the artwork frames. Code: `src/lib/insights.ts` (all figures), `figma/Stats.tsx`, `figma/Wrapped.tsx`, `figma/StatsKit.tsx`.

- **Data rule:** everything comes from shows logged as attended (dates, venues, cities, sets seen, festivals, ratings). Nothing comes from streaming or listening data. A figure the data cannot support is left out, not guessed:
  - genre diversity needs at least 60% of sets to carry a named genre;
  - Underground Explorer needs venue sizes for at least half the shows;
  - Music DNA needs three shows.
- **Music DNA:** five types.
  - **Sonic Nomad:** cities and countries, and shows away from home.
  - **The Loyalist:** share of artists seen at more than one show.
  - **Genre Hopper:** evenness of genres.
  - **Festival Native:** share of shows that were festivals.
  - **Underground Explorer:** venues of 2,000 or fewer.

  The highest score wins, and a second type of 35 or more shows as a “streak”. The fingerprint has five scores:
  - **Exploration:** shows that introduced a new artist.
  - **Diversity:** genre evenness, or show types when genres are thin.
  - **Travel:** shows away from home, plus city and country spread.
  - **Loyalty:** repeat artists.
  - **Frequency:** shows per month, two a month being the maximum.
- **By the Numbers:** All time or one year. It covers:
  - total shows, artists, festivals, cities and countries;
  - most-seen artist and most-visited venue;
  - artist repeat rate and the busiest month and year;
  - a city map and the longest gap between shows;
  - new artists per year, and genre diversity when reliable;
  - attendance as a years × months grid, or day by day for one year;
  - the highest-rated nights.
- **Wrapped:** one cover per year. The recap runs up to 10 slides; any slide without data is skipped:
  1. Intro.
  2. Total shows, compared with the previous year.
  3. The artists you kept coming back to.
  4. First-time artists.
  5. Cities.
  6. Festivals.
  7. Busiest month.
  8. Night of the year.
  9. Music DNA.
  10. Summary, with a 1080×1920 share card.

  Slides advance every 6.5 s and can be paused. Arrow keys, tapping and Esc work. With reduced motion, slides only move when you move them.
- **Chart colours:** the genre series (teal, blue, olive, rose, amber, then a grey for "Other") and the one-hue ramp were checked for colour-vision deficiency and contrast on the night and panel surfaces. Charts have hover and focus tooltips, and a table for screen readers.
