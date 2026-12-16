# Afterset

> **Demo or live.** The sign-in page offers **Continue with Google** (a real account in Supabase) and **Try the demo** (a sample diary kept in the browser, never sent to Supabase). Settings → Account shows when you're in the demo, with **Sign in with Google** and **Leave demo**; leaving resets the sample diary. Without Supabase keys, or with `NEXT_PUBLIC_DEMO_MODE=1`, the site is demo-only and shows just **Try the demo**.


**The music ends. The memories don't.**

A diary for live music. Log the shows you went to (concerts, festivals, DJ sets, raves, gigs), tick the sets you saw, rate and review them, keep lists, and see your stats. Profiles are shareable links.

## Run it

```bash
npm install
npm run dev          # http://localhost:3000 (use -p 3001 if 3000 is taken)
```

Without Supabase the app runs in **local mode**: "Continue with Google" signs you in on this browser, and the diary is saved in localStorage. It starts with a sample diary for `@janedoe` (32 shows). Settings → Import can reload the sample; Settings → Delete account clears it.

Requires Node 18.18 or newer.

| Script | What it does |
| --- | --- |
| `npm run build` / `npm start` | Production build and server |
| `npm run typecheck` | TypeScript check |
| `npm run verify:seed` | Runs the stats engine on the sample diary and checks 32 shows, 47 artists, 8 festivals, 12 cities, 6 countries |
| `npm run verify:wrapped` | Checks the yearly Wrapped data: totals match Stats, photo picks, Fit Check threshold, festival repeats, year edges, ties, night of the year, genre shares |

### Spotify artist search (optional)

Log a show suggests artists as you type: your own artists first, then Spotify's when `SPOTIFY_CLIENT_ID` and `SPOTIFY_CLIENT_SECRET` are set in `.env.local` or in Vercel (server only; never prefix them with `NEXT_PUBLIC_`).

- **How it works:** the browser calls `/api/artists/search`, which uses Spotify's Client Credentials flow on the server. The token is cached. Results are cached for 10 minutes. There is a limit of 40 searches a minute per visitor.
- **When Spotify refuses or is busy:** a 429 is honoured through `Retry-After`. If Spotify refuses the app, search pauses for 10 minutes. Neither case breaks logging: the form says suggestions are unavailable, and any typed name is accepted.
- **What's stored:** only the artist's name, Spotify id and a small profile image. The suggestion list credits Spotify.
- **Eligibility:** Spotify's Personal tier (formerly Development Mode) is for non-commercial use, up to 5 users. A public launch needs its Business tier (a registered business, verified). Spotify's 2026 changelogs keep `GET /search`, capped at 10 results. Check your app's Web API tier in the Spotify dashboard before relying on it.

### setlist.fm

The server routes `/api/setlistfm/*` remain (key `SETLISTFM_API_KEY`, server only), but Log a show no longer uses them. Logging never depends on an external event catalogue.

## Pages

| Route | What's there |
| --- | --- |
| `/` | Landing (signed out) or Home: Going with countdowns, "Went to …? Add your entry" for past plans, recent covers, on this day, this year so far |
| `/sign-in` | One button: Continue with Google |
| `/welcome` | Username, home city and photo, then keep or clear the diary |
| `/add` | Opens Log a show over Home (the same dialog as the Log a show button). Required: artist (or festival), date, city. Optional: venue, rating, and under More details: review, favourite song and moment, who you went with, ticket, photos, Fit Check (up to 3 outfit photos). Festivals can list the artists you saw. A future date must be Going. `?event=<id>` starts from that event |
| `/[username]` | Profile: stats, top four, recent, reviews, lists |
| `/[username]/diary` | Rows by month or a cover grid; filters for year, type, rating, artist, venue, city, tag; sort by date or rating (all in the URL) |
| `/[username]/entry/[id]` | One entry: sets with ratings and notes, photos (choose a cover), Fit Check (add, replace, remove up to 3 outfit photos), details. Edit, add to list, pin to top four, share, delete |
| `/[username]/reviews`, `/lists`, `/list/[slug]`, `/list/new` | Reviews; lists (ranked or not, public or private, reorder, notes) |
| `/[username]/want-to-see` | Artists with a note and priority; seen ones move to a Seen section |
| `/[username]/stats[/year]` | Totals, most seen, venues, per month and year, genres, cities, who you went with, ratings, time (est.) |
| `/[username]/stats?section=wrapped` | Wrapped: a cover for each year with attended shows. Start plays the year as full-screen slides (see below) |
| `/show/[id]`, `/artist/[id]`, `/venue/[id]` | The event, the artist and the venue, with your history |
| `/search` | Shows, artists, venues and lists |
| `/settings` | Profile, account, privacy, import, export (CSV, JSON), delete |

## Code

```
src/
  app/                  Routes (App Router). globals.css holds the whole design system
  components/ui.tsx     Icons, buttons, covers, stars, rows, fields, tabs, bars
  components/Shell.tsx  Nav, toasts, sign-in gate, profile loading
  lib/
    types.ts            Data model
    seed.ts             Sample diary and offline catalogue
    selectors.ts        Joins records into entries and the artist collection
    stats.ts            Statistics
    wrapped.ts          YearlyWrappedData: everything one year's Wrapped shows, built from the stats and Music DNA
    wrappedPosters.ts   Canvas posters for Wrapped (1080×1920 story, 1080×1080 square)
    store.tsx           Library state, actions and saving
    server/setlistfm.ts setlist.fm client (server only)
    server/spotify.ts   Spotify artist search (server only)
    providers/          localStorage, Supabase and catalogue providers
design/                 Figma Make export the UI is built from (reference only, see design/README.md)
archive/v1-ui/          The previous UI, kept for reference
docs/phase-0.md         Product decisions, flows and design system
supabase/schema.sql     Database schema (v1; lists, likes, tags and set ratings are not in it yet)
supabase/migrations/    Changes to run on an existing database (20261214_optional_venue.sql, 20261216_fit_check.sql)
```

### Data model

- **Event**: at a **Venue**, or, when no venue was given, with its own city (`place`). Every entry has `place` (city, country, coordinates); `venue` is optional. **Performance** = one artist at one event.
- **No inferred shared shows:** every log creates the person's own event. Two people logging the same artist in the same city on the same night get two separate events.
- **Missing venues in stats:** shows without a venue still count towards shows, artists, cities and countries. They are left out of venue counts and room-size figures. A city the app doesn't recognise counts as a city, but is not mapped and not counted as a country (type "City, Country" to set the country).
- **Attendance** = one person at one event, once per event, so a festival counts as one show. `performanceIds` are the sets you saw: artist stats use only these. `sets` holds optional per-set ratings and notes.
- Reviews, photos, friends, lists and Want to see hang off the attendance or the user.

Estimated numbers are labelled **est.** in the UI.

### Wrapped

`yearlyWrapped(lib, year)` in `src/lib/wrapped.ts` builds one object for the year; the slides (`components/figma/WrappedSlides.tsx`) and the posters only read it. Only attended shows count. A slide without enough data is left out rather than filled in:

| Slide | Shown when |
| --- | --- |
| Opening, total shows, Music DNA, summary | Always (Music DNA says "too early to call" under 3 shows) |
| In the crowd (contact sheet) | The year has uploaded show photos (up to 24, spread across shows; sample art is never used) |
| In fits (lookbook) | 3 or more Fit Check photos |
| Lineup, new discoveries, festivals | There are artists / first-time artists / festivals |
| Genre universe | Genres are reliable (same rule as Stats); sets with no genre are named, not counted |
| Cities | Any mapped city |
| Busiest month | 2 or more shows; ties are named together |
| Night of the year | A rated or hearted show (highest rating, then a heart); never guessed |

Player: auto-advance with a progress bar, pause, ← → and Space, tap left or right, Escape to leave, Replay. Reduced motion turns off movement and auto-advance. Crowd, fits, lineup, genres and Music DNA have a Save image button; the summary shares a 9:16 poster or saves a 1:1 one. Photos are drawn with CORS; a photo that can't be read is left out of the image.

### Fit Check

Up to 3 outfit photos per attended show, stored as photos with `kind = 'fit'` and never mixed into the show's photos. No ratings, tags or analysis. With Supabase, run `supabase/migrations/20261216_fit_check.sql` first; until then the app saves everything else and says fits can't be saved yet.

## Supabase (not set up yet)

Sign-in already calls Supabase's Google OAuth when `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` are set, but `supabase/schema.sql` is from v1 and doesn't store lists, likes, tags or per-set ratings yet. That is Phase 1. Until then, keep Supabase unset and use local mode.
