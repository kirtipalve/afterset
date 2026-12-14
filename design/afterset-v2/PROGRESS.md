# Afterset v2 — progress

## Milestone 1: foundation, navigation, landing, Home (awaiting visual approval)

Done:
- Tokens: base #101012, surface #19191D, plum #38233F, rust #A05C38, champagne #DCC69D, text #F2EFE9, muted #B7ADB5. Champagne replaces the old yellow accent everywhere (stars, focus rings, active states).
- Type: Instrument Serif (next/font/google) for headlines and posters, Geist for UI, Geist Mono for dates.
- Buttons: warm off-white primary, quiet translucent secondary.
- Desktop rail: 64px, widens to 204px over the page on hover or keyboard focus (no layout shift). Home, Search, Diary, Stats, Log a show; Settings and Profile at the bottom.
- Phone: bottom bar with Home, Search, Diary, Stats, Log, Profile (icons, labelled for screen readers).
- Posters (2:3): chosen cover photo → event poster (`event.imageUrl`) → headliner photo (`artist.imageUrl`) → uploaded photo → typographic poster (six deterministic tones). No official art is invented.
- Ambient: plum/amber radial glow drifting over 22s, fine grain. Entrance fade + 8px rise with stagger; poster hover scale 1.02. All motion off under reduced motion.
- Landing: headline, supporting line, one primary CTA (Get started), Sign in link, poster wall from the sample diary.
- Home: date, greeting, lifetime shows/artists/cities, one Log a show CTA, Coming up with countdowns, Recent nights poster grid, "Did you go?" confirmations, On this day, year link.

Open dependencies / decisions:
- **Sound**: no original or licensed ambient loop exists, so the landing page has no audio and no sound toggle. Add both once a licensed track is supplied.
- **Real artwork**: no event posters or artist photos in the catalogue yet, so everything shows typographic posters or your own photos.
- **"View plans →"** (reference, Coming up) is not shown: there is no plans page yet. It belongs with the unified Diary (milestone 2).
- Other screens (Diary, Log, Stats, entry, settings…) only pick up the new tokens and rail for now.
