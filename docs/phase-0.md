# Afterset — Phase 0: flow, design system, Figma prompts

Status: **draft for review**. Decided so far: Add a show, Google-only sign-in, amber accent, static landing image, Rate sets toggle, Wrapped kept for Phase 6. Nothing in the app changes until this is signed off.

---

## 1. Decisions so far

| Topic | Decision |
| --- | --- |
| What it is | A logbook for live music. Documentation first. |
| Social | Not in v1. The data model is built so it can become a Letterboxd-style social app later (follows, feed, likes, comments). Profiles are public and shareable from day one. |
| What you log | **The show** (one entry per event, so a festival is one entry). Inside it you tick the **sets** you saw and can rate each one. Artist history is built from those sets. |
| Catalogue | setlist.fm for events, venues and lineups (needs a free API key). Songs and setlists are not logged. MusicBrainz for artist details. Manual entry always available. |
| Covers | Generated typographic cover by default. Your own photo replaces it. |
| Platform | A website people can open from a shared link, built mobile-first. |
| Accounts | Sign in is required to add shows. Profiles, entries and lists can be viewed without an account. |
| Look | Start fresh. Minimal. |

### Why log the show, not the artist

- A night has openers. A festival has 15 sets. Logging per artist would turn one festival into 15 entries and inflate "shows attended".
- Logging the show keeps the diary honest: one row per night out.
- Artist history still works: "seen 5 times" counts the shows where you ticked that artist.
- If you only care about the headliner, you tick just them. One tap.

### Wording

"Log last night" is gone. The main button needs a name. Options:

| Option | Feels like |
| --- | --- |
| **Add a show** *(recommended)* | Plain, obvious, works for festivals too |
| Log a show | Closer to Letterboxd's "Log" |
| New entry | Diary-like, a bit dry |
| I went | Personal, but odd as a button label |

The rest of the vocabulary:

| Thing | Word |
| --- | --- |
| One event you went to | **Show** |
| Your record of it | **Entry** |
| An artist's performance within a show | **Set** |
| Chronological list of your entries | **Diary** |
| Artists you want to see | **Want to see** |
| A show you have tickets for | **Going** |

---

## 2. Site map

Everything public is a clean URL that can be shared.

| URL | Page | Signed out can see |
| --- | --- | --- |
| `/` | Landing (signed out) or Home (signed in) | ✓ (landing) |
| `/sign-in` | Sign in with Google (also creates the account) | ✓ |
| `/welcome` | Onboarding after first sign-up | |
| `/add` | Add a show (opens as a sheet on desktop) | |
| `/[username]` | Profile | ✓ |
| `/[username]/diary` | Diary | ✓ |
| `/[username]/entry/[id]` | One entry | ✓ |
| `/[username]/reviews` | Entries with written reviews | ✓ |
| `/[username]/lists` and `/[username]/list/[slug]` | Lists | ✓ |
| `/[username]/want-to-see` | Want to see | ✓ |
| `/[username]/stats` and `/[username]/stats/[year]` | Stats | ✓ |
| `/show/[id]` | Show (the event itself) | ✓ |
| `/artist/[id]` | Artist | ✓ |
| `/venue/[id]` | Venue | ✓ |
| `/search` | Search | ✓ |
| `/settings`, `/settings/import` | Account, privacy, import, export | |

Profiles live at `/[username]` (like `afterset.app/noor`) rather than `/u/noor`, because it's shorter to share. That means usernames can't be `add`, `search`, `settings` and the other route names.

---

## 3. Flow, page by page

Each page lists its purpose, what's on it, what you can do, and the empty state. **Open** marks decisions for you.

### 3.1 Landing (signed out)

- **Purpose:** explain it in 5 seconds and get people to sign up.
- **Content:** name, one-line pitch, a static image of a sample profile (covers in a grid), three short feature lines (Diary · Lists · Stats).
- **Actions:** Continue with Google (Create account / Sign in are the same action).
- **Decided:** static image, no live demo account.

### 3.2 Sign in

- **Sign up and sign in:** one screen, one button, **Continue with Google**. Google only; no email or passwords.
- Google gives us the name and photo, so Welcome pre-fills display name and avatar.
- **After sign up →** Welcome. **After sign in →** Home.

### 3.3 Welcome (onboarding, 3 short steps, all skippable after step 1)

1. **Username** (required, live availability check). Display name pre-filled from Google, editable.
2. **Home city** (powers travel stats). Avatar pre-filled from Google, changeable.
3. **Import your history:** enter a setlist.fm username to pull your "attended" shows, upload a CSV, or skip.

→ Lands on Home, with the import running in the background if chosen.

### 3.4 Home (signed in)

Without social, Home is about you:

- **Add a show** (primary button).
- **Going:** upcoming shows with a countdown. After the date passes, the show moves to a prompt: "Went to Four Tet NYE? Add your entry".
- **Recent entries:** last 6 covers.
- **On this day:** "3 years ago today: ODESZA at the Gorge." Good for a documentation app.
- **This year so far:** shows · artists · cities, linking to Stats.
- **Empty state:** "Your diary starts with one show" plus Add a show and Import.

### 3.5 Add a show

Three steps on one screen, with sections that open as you go. Target: under 30 seconds.

1. **Find it.** One search box: artist, festival, venue, or "artist + city + year". Results show date · venue · city. Can't find it → **Add manually** (name, type, date or dates, venue, city, artists).
2. **Sets you saw.** Single-artist shows are ticked already. Festivals and multi-artist bills show the lineup to tick (with a "Select all"). Each ticked set can have an optional rating.
3. **Your entry.** All optional: rating for the night (half stars) · ♥ · review · tags · who you went with (free-text names) · photos · ticket (price, section, stub photo) · "contains spoilers"? *(probably not needed for music)*.

- **Going vs went:** a future date makes it a **Going** entry automatically. No review fields.
- **Already logged this show?** Opens your existing entry instead of making a duplicate.
- **Save →** the entry page.
- **Decided:** per-set ratings sit behind a **Rate sets** toggle, so the fast path stays fast.

### 3.6 Entry (`/[username]/entry/[id]`)

Your record of one show. This is the page people share.

- **Header:** cover, show name, date, venue · city, your rating, ♥.
- **Review** (if any).
- **Sets:** each set you saw with its rating and note. Tap → artist page.
- **Photos**, **ticket**, **went with**, **tags**.
- **Owner actions:** Edit · Change cover · Add to list · Delete.
- **Footer:** "Show details →" link to the show page.

### 3.7 Diary (`/[username]/diary`)

- **Default view:** rows grouped by month.
  `DAY · cover · show name · venue, city · ★ rating · ♥ · ↻n (nth time seeing the headliner) · review icon`
- **Toggle:** cover grid.
- **Filters:** year · type (concert, festival, DJ set, rave, gig) · rating · artist · venue · city · tag. Sort by date (default), rating.
- **Empty state:** Add a show / Import.

### 3.8 Profile (`/[username]`)

- **Header:** avatar, display name, @username, bio, home city, and three numbers: **Shows · Artists · This year**.
- **Top four:** pinned entries (owner picks from any entry).
- **Recent:** last 8 covers, linking to Diary.
- **Recent reviews:** last 3.
- **Lists:** latest 2–3.
- **Tabs:** Profile · Diary · Reviews · Lists · Want to see · Stats.
- **Owner extras:** Edit profile · Share profile (copy link).

### 3.9 Show (`/show/[id]`)

The event itself, not your entry.

- Name, type, dates, venue (→ venue page), lineup (→ artist pages).
- **Your entry** if you have one, otherwise **Add to diary** and **Mark as going**.
- Later, with social: everyone's ratings and reviews.

### 3.10 Artist (`/artist/[id]`)

- Name, photo or cover, genre, origin.
- **You and them:** times seen, first time, latest, average set rating.
- **Your shows with them** as diary rows.
- **Want to see** toggle (shown when you haven't seen them).
- Later: their recent and upcoming shows from setlist.fm.

### 3.11 Venue (`/venue/[id]`)

- Name, city, small map.
- **Your shows here** as diary rows, visit count, average rating.

### 3.12 Lists

- **List page:** title, description, ranked or unranked, items (shows, artists or venues), each with an optional note.
- **Create/edit:** title → choose type → add items by search → drag to reorder → public/private.

### 3.13 Want to see

A list of artists with an optional note and priority. When you add a show that includes one of them, it moves to a "Seen ✓" section rather than disappearing.

### 3.14 Search

One box, tabs for **Shows · Artists · Venues · Lists**. Signed-out users can search too. With social later: **People**.

### 3.15 Stats (`/[username]/stats`)

Calm, readable, one column. All time or one year.

- Shows, artists, festivals, cities, countries.
- Most-seen artists, most-visited venues, busiest month, shows per year.
- Genres, map of cities, who you went with most.
- Estimates labelled as such.
- **Decided:** the story-style Wrapped stays as a separate, once-a-year feature, rebuilt in Phase 6.

### 3.16 Settings

Profile · account (email, sign-in methods) · privacy (public/private profile) · import (setlist.fm, CSV) · export (CSV, JSON) · delete account.

---

## 4. Design system

### Principles

1. **Content is the colour.** The interface is greys. Covers and photos supply the colour.
2. **Dense, but with room to breathe.** Many items per screen, consistent spacing.
3. **One accent.** Used for the primary action, ratings and active state. Nothing else.
4. **Type does the hierarchy.** Size and weight, not boxes and borders.
5. **Motion only for feedback.** No decorative animation.

### Colour (dark theme first)

| Token | Value | Use |
| --- | --- | --- |
| `bg` | `#101114` | Page |
| `surface` | `#17191D` | Cards, sheets, inputs |
| `surface-2` | `#1F2227` | Hover, selected rows |
| `line` | `#2A2D33` | Dividers |
| `text` | `#ECEAE6` | Primary text |
| `text-2` | `#9A9EA6` | Secondary text |
| `text-3` | `#62666E` | Hints, meta |
| `accent` | `#E8C547` *(warm stage-light amber)* | Primary button, stars, active tab |
| `heart` | `#E0607E` | ♥ only |

**Decided:** amber.

### Type

- **UI and display:** Geist (free, neutral, good numbers).
- **Meta** (dates, counts, ticket details): Geist Mono.
- **Scale:** 12 / 13 / 15 / 17 / 20 / 28 / 40. Body text 15. Page titles 28 (mobile) to 40 (desktop). Weights 400, 500 and 600 only.

### Spacing and shape

- 4px grid. Common gaps: 8, 12, 16, 24, 40.
- Corner radius: 4px on covers, 8px on cards and inputs, full round on avatars and pill buttons.
- Content width: 1080px max on desktop.

### Core components

| Component | Notes |
| --- | --- |
| **Cover** | 2:3 portrait. Generated: solid colour from a fixed set of 12 muted tones (picked from the artist name), headliner name in 600 weight, date and city in mono at the bottom. Photo covers are cropped to 2:3. Sizes 48 / 72 / 120 / 200. |
| **Diary row** | Described in 3.7. 56px high on mobile. |
| **Star rating** | Half stars, display and input versions, in accent colour. |
| **Set row** | Artist, set rating, note. |
| **Stat strip** | 3–5 numbers with labels, no boxes. |
| **Buttons** | Primary (accent fill), secondary (outline), text. |
| **Inputs** | Text, search with results, date, tag input, people input. |
| **Sheet** | Bottom sheet on mobile, centred modal on desktop. Used by Add a show. |
| **Tabs**, **filter chips**, **empty state**, **toast** | |

### Layout

- **Mobile:** top bar with logo, search and avatar; bottom bar with Home · Diary · **Add** · Lists · Profile.
- **Desktop:** a single top bar: logo · Home · Diary · Lists · Stats · search · **Add a show** · avatar.

---

## 5. Figma prompts

> These are the prompts as sent. The resulting design is in `design/figma-ui/` and is built into the app. Songs and setlists, which some prompts mention, were dropped afterwards: Afterset logs shows and sets, not songs. The email sign-in and "See a sample profile" button that Figma added were also left out (Google only, static landing image).

Paste the **style prompt** first, then one page prompt at a time. Each page asks for a 390px mobile frame and a 1440px desktop frame.

### 5.0 Style prompt (paste first)

> Design system for "Afterset", a website for documenting the live music shows you've been to: concerts, festivals, DJ sets, raves. It is a personal logbook, used to record and browse years of shows. The feel is minimal, calm and dense, like a well-made archive. Content supplies the colour; the interface stays neutral.
>
> Dark theme. Colours: page #101114, surfaces #17191D, hover #1F2227, dividers #2A2D33, primary text #ECEAE6, secondary text #9A9EA6, hints #62666E. One accent, #E8C547 (warm amber), used only for the primary button, star ratings and the active tab. Heart icon #E0607E. No gradients, no glows, no drop shadows except on sheets.
>
> Type: Geist for everything; Geist Mono for dates, counts and ticket details. Sizes 12, 13, 15, 17, 20, 28, 40. Weights 400, 500, 600 only. Body 15.
>
> 4px spacing grid. Radius: 4px on covers, 8px on cards and inputs, fully round on avatars and pill buttons. Max content width 1080px.
>
> Key component: the Cover, a 2:3 portrait tile representing one show. Default generated covers are a solid muted colour (choose from 12 muted tones such as dusty rose, slate blue, olive, terracotta, plum, teal), with the headliner's name in large 600-weight text at the top left and the date and city in small mono text at the bottom left. Some covers are concert photos instead. Covers appear at 48, 72, 120 and 200px wide.
>
> Other components: half-star rating (display and input), diary row, set row, stat strip (numbers with small labels, no boxes), primary/secondary/text buttons, text input, search input with results dropdown, tag input, filter chips, tabs, bottom sheet (mobile) / modal (desktop), toast, empty state.
>
> Navigation. Mobile: top bar (logo "afterset" in lowercase 600 weight, search icon, avatar) and bottom bar (Home, Diary, a central accent "+" button, Lists, Profile). Desktop: one top bar with logo, Home, Diary, Lists, Stats, search field, an accent "Add a show" pill button, avatar.
>
> Create a components page showing all of the above.

### 5.1 Landing (signed out)

> Using the Afterset style, design the signed-out landing page. Top bar: logo and a "Sign in" text button. Hero: headline "Every show you've ever been to." and subline "Afterset is a diary for live music. Log the nights, keep the details, see the whole story." One accent button "Continue with Google" with the Google icon. Below: a static image of a sample profile, framed like a browser window, showing a grid of 18 covers (mix of generated covers and concert photos). Then three short columns: "Diary: every show, in order, with ratings and notes." "Lists: rank your best sets, venues, festivals." "Stats: artists, cities and songs heard live, counted for you." Footer with small links. Mobile 390 and desktop 1440.

### 5.2 Sign in

> Using the Afterset style, design the sign-in screen. Centred card, 400px wide on desktop, full-width on mobile. Logo "afterset" at top, headline "Every show you've ever been to.", one secondary button "Continue with Google" with the Google icon, and small text under it: "By continuing you agree to the Terms and Privacy Policy." Also show a loading state of the button and an error toast "Couldn't sign in with Google. Try again." Mobile 390 and desktop 1440.

### 5.3 Welcome (onboarding)

> Using the Afterset style, design a 3-step onboarding with a small "1 of 3" progress indicator. Step 1 "Pick a username": username field with a green "available" check and the preview "afterset.app/noor", display name field pre-filled "Noor Vance", Continue button. Step 2 "About you": avatar pre-filled from Google with a "Change" link, home city field with autocomplete, Continue and Skip. Step 3 "Bring your history": option cards "Import from setlist.fm" (username field), "Upload a CSV", "Start fresh". Finish button. Mobile 390 and desktop 1440.

### 5.4 Home (signed in)

> Using the Afterset style, design the signed-in home page for Noor. Greeting "Evening, Noor." Accent pill "Add a show". Section "Going": two horizontal cards, "Four Tet NYE · Alexandra Palace, London · 31 Dec · in 18 days" and "Anyma: ÆDEN · Sphere, Las Vegas · 22 Jan · in 40 days". Section "Recent": a row of 6 covers (Tyler, The Creator; Fred again.. & Skrillex; RÜFÜS DU SOL; Circoloco; Calvin Harris; Governors Ball 2026) with star ratings under each. Section "On this day": "3 years ago: ODESZA at The Gorge Amphitheatre" with a small cover. Section "2026 so far": stat strip 10 shows · 17 artists · 6 cities, with a "See stats" link. Mobile 390 with bottom navigation, desktop 1440 with top navigation.

### 5.5 Add a show (sheet)

> Using the Afterset style, design the "Add a show" flow as a bottom sheet on mobile and a 640px modal on desktop. Show 3 states. State 1, search: large search field "Artist, festival or venue" with results rows (small cover, "Sónar 2026", "18–20 Jun 2026 · Parc del Fòrum, Barcelona", type chip "Festival"), and a text button "Can't find it? Add manually". State 2, sets: header with the chosen show, "Which sets did you see?", list of 5 artists with checkboxes (Bicep and Floating Points checked), "Select all", a toggle "Rate sets". State 3, your entry: half-star rating input for the night, heart toggle, review textarea "Write about it…", tags input, "Went with" people input with chips "Maya", "Inès", photo upload tiles, collapsible "Ticket" section (price, section, stub photo). Sticky footer with accent "Save" button. Mobile 390 and desktop 1440.

### 5.6 Add manually

> Using the Afterset style, design the manual version of "Add a show". Fields: show name, type chips (Concert, Festival, DJ set, Rave, Gig), date (and end date when Festival is selected), venue, city with autocomplete, artists as a tag input. Helper text "Name, date and city are all we need." Accent "Continue" button. Mobile 390 and desktop 1440.

### 5.7 Entry

> Using the Afterset style, design one diary entry page for "Tomorrowland 2025" by Noor. Header: 200px cover on the left (on mobile, centred above), show name, "25–27 Jul 2025 · De Schorre, Boom, Belgium", 5-star rating, filled heart, "Noor's entry". Review in 17px text: "Like walking into a fairytale someone built for ravers. SHM closing the mainstage, fireworks reflecting in the lake." Section "Sets": rows for Swedish House Mafia (5 stars, note "Don't You Worry Child with fireworks"), Charlotte de Witte (4.5), Boris Brejcha (4), Anyma (5); each row expands to a setlist where some songs have a small marker meaning "heard live before". Section "Photos": 3 photos in a grid. Section "Details": went with Leo, Maya; ticket €390; tags "festival", "belgium". Owner actions: Edit, Add to list, Share. Link "Show details". Mobile 390 and desktop 1440.

### 5.8 Diary

> Using the Afterset style, design Noor's diary. Title "Diary" with count "32 shows". Filter chips row: Year, Type, Rating, Artist, Venue, City, Tag, and a list/grid view toggle. Rows grouped under month headings ("AUGUST 2026"). Each row: day number in mono, 48px cover, show name (600 weight) with venue and city under it in secondary text, star rating, heart icon if liked, "↻5" badge meaning fifth time seeing this headliner, review and setlist icons. Example rows: 28 Fred again.. & Skrillex, Barclays Center, New York, 5 stars, ↻5; 15 RÜFÜS DU SOL, The Gorge Amphitheatre, George, 5 stars, ↻2; 03 Circoloco, DC-10, Ibiza, 4.5 stars; 01 Calvin Harris, Ushuaïa, Ibiza, 4.5 stars. Also show the grid view with covers in 6 columns (desktop) / 3 columns (mobile). Mobile 390 and desktop 1440.

### 5.9 Profile

> Using the Afterset style, design Noor's public profile at afterset.app/noor. Header: 88px avatar, "Noor Vance", "@noor · New York", bio "Chasing basslines across time zones.", stat strip "32 Shows · 47 Artists · 10 This year", buttons "Edit profile" and "Share" (owner view). Tabs: Profile, Diary, Reviews, Lists, Want to see, Stats. Section "Top four": 4 covers at 120–160px (ODESZA, Fred again.. Four Tet & Skrillex, Tomorrowland 2025, RÜFÜS DU SOL). Section "Recent": 8 small covers with stars. Section "Recent reviews": 2 review cards (small cover, show name, rating, two lines of text). Section "Lists": 2 list cards with 4 stacked covers each ("Sunset sets, ranked", "Every warehouse I've danced in"). Mobile 390 and desktop 1440.

### 5.10 Show page

> Using the Afterset style, design the page for the show "Coachella 2026", the event itself. Header: cover, name, "10–12 Apr 2026 · Empire Polo Club, Indio, US", type chip "Festival". Your entry summary: "You went · 5 stars · View entry". Lineup grid of artist names with small avatars; the ones you saw are marked with a check. Setlists section with one expanded (Fred again..). Mobile 390 and desktop 1440.

### 5.11 Artist page

> Using the Afterset style, design the artist page for "Fred again..". Header: square photo, name, "House · London, UK". Block "You and Fred again..": stat strip "5 times seen · First 25 Feb 2023 · Latest 28 Aug 2026 · Avg set 5.0". Section "Songs heard live": ranked list with counts ("Delilah (pull me out of this) ×4", "Rumble ×3", "adore u ×2"). Section "Your shows": 5 diary rows. Mobile 390 and desktop 1440.

### 5.12 Venue page

> Using the Afterset style, design the venue page for "The Gorge Amphitheatre, George, United States". Small muted map with one pin. Stat strip "2 visits · Avg 5.0 · First 2 Sep 2023". Section "Your shows here": 2 diary rows (ODESZA 2023, RÜFÜS DU SOL 2026). Mobile 390 and desktop 1440.

### 5.13 Lists

> Using the Afterset style, design two screens. 1) A list page "Sunset sets, ranked" by Noor: description line, "Ranked · 6 shows", numbered items each with a cover, show name, date and venue, and a one-line note. 2) The create/edit list screen: title field, description, type selector (Shows / Artists / Venues), ranked toggle, public toggle, search field to add items, items with drag handles and a remove button, accent "Save list". Mobile 390 and desktop 1440.

### 5.14 Want to see

> Using the Afterset style, design Noor's "Want to see" page. Rows: artist photo, name, note in secondary text ("In a field, at night, at full volume"), priority shown as 1–3 small dots, a "Going" badge when tickets are booked (LCD Soundsystem). Add field at the top "Add an artist". A collapsed section at the bottom "Seen ✓ (3)". Mobile 390 and desktop 1440.

### 5.15 Search

> Using the Afterset style, design the search page with the query "gorge". Tabs: Shows, Artists, Venues, Lists. Shows tab active: rows with a small cover, show name, date, venue. Include an empty-results state and a recent-searches state. Mobile 390 and desktop 1440.

### 5.16 Stats

> Using the Afterset style, design Noor's stats page. Toggle: All time / 2026 / 2025 / 2024. Big stat strip: 32 shows, 47 artists, 8 festivals, 12 cities, 6 countries. Sections, single column, calm: "Most seen" (ranked artists with thin horizontal bars), "Most visited venues", "Shows per month" (12 thin bars, August highlighted in accent), "Shows per year" (thin bars), "Genres" (one thin segmented bar with a labelled legend), "Cities" (muted map with dots plus a list), "Went with most" (avatars with counts), "Songs heard live most". Estimates such as "Hours of music (est.)" carry a small "est." label. Mobile 390 and desktop 1440.

### 5.17 Settings

> Using the Afterset style, design settings with a left menu on desktop and a list on mobile: Profile (avatar, display name, username, bio, home city), Account (signed in with Google, email shown read-only), Privacy (public profile toggle), Import (setlist.fm username field, CSV upload with a template link), Export (CSV, JSON buttons), Delete account (text button in red). Mobile 390 and desktop 1440.

### 5.18 Empty and error states

> Using the Afterset style, design empty states for: new user's Home ("Your diary starts with one show" with Add a show and Import buttons), empty Diary, empty Lists, empty Want to see, a 404 page ("This show isn't on the lineup."), and an offline/error toast. Mobile 390.

---

## 6. Phase 0 sign-off checklist

- [x] Wording: main button is **Add a show** (vocabulary table still open for comments)
- [x] Sign-in: **Google only**
- [x] Section 3 open items decided
- [x] Accent colour: amber `#E8C547`
- [x] Figma designs reviewed and built into the app (`design/figma-ui/`, 2026-12-13)
- [x] setlist.fm API key, saved in `.env.local` as `SETLISTFM_API_KEY` (limits: 2 requests/second, 1,440/day)

Phase 0 is signed off. Already done ahead of Phase 1: the component library and every page from the Figma designs, Google-only sign-in (local mode until Supabase is connected), and setlist.fm search through our own server routes. Still to do in Phase 1: Supabase schema v2 (lists, likes, tags, per-set ratings are local-only today) and Google OAuth setup.
