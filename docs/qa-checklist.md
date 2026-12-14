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
- [ ] `/add`: search the sample shows and setlist.fm ("fred again india", "odesza 2023", "fred again in mumbai")
  - [ ] Pick a show → tick sets → Rate sets → per-set stars and notes
  - [ ] Rating (half stars), ♥, review, tags, went with, photos, ticket → Save entry → lands on the entry
  - [ ] A future date → "Add to Going"
  - [ ] A show already in your diary shows the notice with a link to it
- [ ] `/add?mode=manual`: name, type chips, dates (end date only for festivals), venue, city, artists; Continue stays disabled until name, date and city are filled
- [ ] `/janedoe`: profile. Stats strip, tabs, top four, recent, reviews, lists, Edit profile, Share
- [ ] `/janedoe/diary`: rows by month, grid view, every filter, sort by rating, Clear, ↻ repeat counts
- [ ] `/janedoe/entry/a-e19`: entry
  - [ ] Sets open to show notes and link to the artist
  - [ ] Photos: Use as cover, delete, Add photos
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
- [ ] `/show/e25`: lineup marks the sets you saw, "You went" card. `/show/c01`: "Add to diary"
- [ ] `/artist/fred-again`: times seen, first/latest, average set rating, your shows. `/artist/radiohead`: Want to see button
- [ ] `/venue/gorge`: map link, visits, average rating, your shows here
- [ ] `/search?q=fred`: Shows, Artists, Venues, Lists tabs; no-results state; recent searches
- [ ] `/settings`: Profile, Account (Sign out), Privacy toggle, Import (sample diary, JSON restore), Export (CSV, JSON), Delete account
- [ ] `/nope`: 404 page
