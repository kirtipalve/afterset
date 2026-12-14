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

### setlist.fm

Add a show searches setlist.fm when `SETLISTFM_API_KEY` is set in `.env.local` (server only, never sent to the browser). Calls go through `/api/setlistfm/*`, are spaced at least 600 ms apart and cached for a day, to stay inside setlist.fm's limits (2 a second, 1,440 a day). Setlists at the same venue on the same date are grouped into one show, so a festival is one entry. Songs are ignored. Without a key, search falls back to the built-in catalogue.

## Pages

| Route | What's there |
| --- | --- |
| `/` | Landing (signed out) or Home: Going with countdowns, "Went to …? Add your entry" for past plans, recent covers, on this day, this year so far |
| `/sign-in` | One button: Continue with Google |
| `/welcome` | Username, home city and photo, then keep or clear the diary |
| `/add` | Find a show (built-in catalogue and setlist.fm) or add manually → tick the sets you saw, optional per-set ratings ("Rate sets") → rating, ♥, review, tags, who you went with, photos, ticket. Future dates become Going |
| `/[username]` | Profile: stats, top four, recent, reviews, lists |
| `/[username]/diary` | Rows by month or a cover grid; filters for year, type, rating, artist, venue, city, tag; sort by date or rating (all in the URL) |
| `/[username]/entry/[id]` | One entry: sets with ratings and notes, photos (choose a cover), details. Edit, add to list, pin to top four, share, delete |
| `/[username]/reviews`, `/lists`, `/list/[slug]`, `/list/new` | Reviews; lists (ranked or not, public or private, reorder, notes) |
| `/[username]/want-to-see` | Artists with a note and priority; seen ones move to a Seen section |
| `/[username]/stats[/year]` | Totals, most seen, venues, per month and year, genres, cities, who you went with, ratings, time (est.) |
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
    store.tsx           Library state, actions and saving
    server/setlistfm.ts setlist.fm client (server only)
    setlistfm-client.ts Browser side: calls our routes and maps shows into the data model
    providers/          localStorage, Supabase and catalogue providers
design/                 Figma Make export the UI is built from (reference only, see design/README.md)
archive/v1-ui/          The previous UI, kept for reference
docs/phase-0.md         Product decisions, flows and design system
supabase/schema.sql     Database schema (v1; lists, likes, tags and set ratings are not in it yet)
```

### Data model

- **Event** at a **Venue**; **Performance** = one artist at one event.
- **Attendance** = one person at one event, once per event, so a festival counts as one show. `performanceIds` are the sets you saw: artist stats use only these. `sets` holds optional per-set ratings and notes.
- Reviews, photos, friends, lists and Want to see hang off the attendance or the user.

Estimated numbers are labelled **est.** in the UI.

## Supabase (not set up yet)

Sign-in already calls Supabase's Google OAuth when `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` are set, but `supabase/schema.sql` is from v1 and doesn't store lists, likes, tags or per-set ratings yet. That is Phase 1. Until then, keep Supabase unset and use local mode.
