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
  - [ ] A future date with Attended shows an error; Going saves it to Coming up
  - [ ] Stats with a venue-less show: shows, artists, cities and countries count it; venues don't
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

## People (needs Supabase and two Google accounts; not in the demo)

- [ ] Your profile: follower and following counts, Find people, Requests
- [ ] Find people: partial username matches; names and bios don't match; Follow, Following and Requested buttons
- [ ] Follow a public profile: Following at once, count goes up; tap Following to unfollow
- [ ] Follow a private profile: Requested; their profile shows "This account is private" and no diary
- [ ] The private account sees a dot on Profile and the request in Requests; Accept shows the diary to the follower; Decline doesn't
- [ ] Followers and following lists: search, Follow and unfollow from the list; disabled on a private profile you don't follow
- [ ] ⋯ on a follower's profile: Remove from your followers
- [ ] Block from ⋯: follows and tags between you disappear; they get "No one here by that name" on your profile; Settings → Privacy lists them; Unblock
- [ ] Log a show → More details → Went with (Afterset people): pick a username, save, "Tag sent"
- [ ] The tagged person: Requests shows the show, date and city; Accept puts their username on the entry, Decline doesn't; nothing is added to their diary
- [ ] Entry page: owner can tag more people and cancel pending tags; the tagged person can Remove me; others only see accepted tags
- [ ] Settings → Privacy: switching public and private changes the hint; going public accepts waiting requests
