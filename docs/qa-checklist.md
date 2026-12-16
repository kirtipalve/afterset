# Afterset: page-by-page check

Run `npm run dev -- -p 3001` and open http://localhost:3001. Check every page at phone size (bottom nav, no sideways scrolling) and desktop size.

To start signed out again: Settings → Account → Sign out.

## Signed out

- [ ] `/`: landing. Headline, wall of covers, "Continue with Google", three feature columns, footer
- [ ] `/sign-in`: one Google button, local-mode note
- [ ] `/janedoe`: public profile. No Edit button; Share copies the link
- [ ] `/add`: sends you to sign in, then back to /add

## Getting started

- [ ] `/welcome`: username check (try "ab", "add", spaces), home city suggestions, photo upload, keep or clear the diary, Save & exit

## Signed in

- [ ] `/`: Home. Greeting, Going countdowns, "Went to …?" prompt (appears once a Going date has passed), Recent, This year
- [ ] Log a show (Home, Diary, Stats, or `/add`): the dialog opens over the page
  - [ ] Only artist, date (defaults to today) and city: saves; no venue shown; city counts on Home
  - [ ] Artist suggestions: your artists first; arrow keys + Enter pick; Escape closes the list, then the dialog
  - [ ] With Spotify keys: Spotify suggestions with photos and "Artist suggestions from Spotify"; without keys or when Spotify fails, typing a name still works
  - [ ] Festival: tick "It was a festival", festival names suggested, add artists you saw (optional), last day
  - [ ] Venue (optional), rating, More details: review, favourite song and moment, went with, ticket, photos
  - [ ] Fit Check: pick 4 photos, 3 are kept; replace one, remove one; saved fits don't appear under Photos. Hidden when Going
  - [ ] A future date with Attended shows an error; Going saves it to Coming up
  - [ ] Stats with a venue-less show: shows, artists, cities and countries count it; venues don't
- [ ] `/janedoe`: profile. Stats strip, tabs, top four, recent, reviews, lists, Edit profile, Share
- [ ] `/janedoe/diary`: rows by month, grid view, every filter, sort by rating, Clear, ↻ repeat counts
- [ ] `/janedoe/entry/a-e19`: entry
  - [ ] Sets open to show notes and link to the artist
  - [ ] Photos: Use as cover, delete, Add photos
  - [ ] Fit Check: add (stops at 3), replace, remove (asks first). Not shown on Going entries, or to visitors when empty
  - [ ] Details: went with, ticket, tag links into the diary
  - [ ] Add to list menu, Pin/Unpin (top four is max 4), Share, Delete entry
- [ ] `/janedoe/entry/a-e19?edit=1`: edit everything, untick a set, Rate sets toggle, Cancel, Save
- [ ] `/janedoe/entry/a-u01`: Going entry. No rating or photos
- [ ] `/janedoe/reviews`: every written review
- [ ] `/janedoe/lists`: both sample lists, New list
- [ ] `/janedoe/list/sunset-sets-ranked`: ranked view; Edit list → rename, reorder, notes, Ranked/Public switches, Delete list
- [ ] `/janedoe/list/new`: create a list, add shows by search
- [ ] `/janedoe/want-to-see`: add an artist, edit a note, priority dots, remove, GOING badge (LCD Soundsystem), Seen section
- [ ] `/janedoe/stats` and `/janedoe/stats/2025`: year switcher, every section, bar links to artist/venue pages
- [ ] `/janedoe/stats?section=wrapped`: a cover per year with attended shows; Start plays the slides
  - [ ] Auto-advance, pause/play, ← → and Space, click left third / right, Escape leaves, Replay restarts
  - [ ] Slides without data are skipped (no photos → no crowd slide; under 3 fits → no fits slide; no rating or heart → no night of the year)
  - [ ] Save image on crowd, fits, lineup, genres, Music DNA (1080×1920); summary: Share (9:16) and Save square (1:1)
  - [ ] Arrow keys still work after saving an image
  - [ ] With reduced motion: no movement, no auto-advance
- [ ] `/show/e25`: lineup marks the sets you saw, "You went" card. `/show/c01`: "Add to diary"
- [ ] `/artist/fred-again`: times seen, first/latest, average set rating, your shows. `/artist/radiohead`: Want to see button
- [ ] `/venue/gorge`: map link, visits, average rating, your shows here
- [ ] `/search?q=fred`: Shows, Artists, Venues, Lists tabs; no-results state; recent searches
- [ ] `/settings`: Profile, Account (Sign out), Privacy toggle, Import (sample diary, JSON restore), Export (CSV, JSON), Delete account
- [ ] `/nope`: 404 page
