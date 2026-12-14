# Afterset v2 — design contract

Open reference.html in a browser before coding. It is a static composition reference, not production code. Sample posters and numbers are illustrative. Real event artwork is preferred.

## Visual language
Partiful's compact navigation and ambient atmosphere, Letterboxd's archive, Spotify Wrapped's expressive storytelling. Independent music magazine, not admin dashboard.
- Base #101012; surface #19191D; plum #38233F; amber #A05C38; champagne #DCC69D; text #F2EFE9; muted #B7ADB5.
- Instrument Serif for selective editorial headlines, Geist for UI, Geist Mono or IBM Plex Mono for dates. Reference uses Georgia as offline substitute.
- Desktop content max 1200px, generous 48–64px section rhythm, 16–24px card gaps. Buttons 36–40px, warm off-white primary, restrained secondary. No duplicate primary CTA in same content area.
- Soft radial plum/amber hero gradient fading to base; slow 15–25s ambient motion, subtle grain. No neon dashboard, heavy outlines, excessive pills, glass cards or large sidebar.
- 64px desktop rail expands to 200–204px overlay on hover/focus, no layout shift. Home, Search, Diary, Stats; profile/settings bottom. Responsive web bottom nav.
- Posters 2:3, real event poster first, artist photo second, deterministic typographic fallback. Explicit personal cover choice overrides. Never fabricate official art.
- Entrance fade + 8px rise, subtle stagger, hover scale 1.02, 250ms rail transition; respect reduced motion.

## Screens
Landing: emotional headline “The music ends. The memories don't.” supporting line, artwork wall, one primary CTA, sign in, muted-by-default optional original/licensed ambient house loop with accessible toggle. No audio until user opts in.
Home: date, greeting, lifetime shows/artists/cities, one log CTA, compact upcoming cards with countdown, recent poster grid, On This Day, attendance confirmation, year recap link. Keep existing functionality.
Diary: merge collection navigation into archive. All Shows, Favourites, Lists, Want to See; reviews within entries and filter. Poster grid, chronological timeline, calendar, filters. Keep existing deep links.
Log: search or manual entry, future/past attendance, festival set selection and optional per-set ratings; quick save, optional details and later enrichment. Preserve one attendance per festival.
Stats: Music DNA, By the Numbers, Wrapped. Editorial insight cards, distinct cream/plum/rust accents, not generic KPI tiles. Personality is playful and computed from actual attendance. Dimensions discovery/diversity/travel/loyalty/frequency. Define and test scoring; suppress claims without sufficient data. Musical eras, repeat artists, new artists, peak month, drought, geography, festivals, venues, companions where supported. Annual/lifetime recap with user-controlled progression and downloadable cards.
Profile: top four, highlights, public diary/lists respecting privacy.
Onboarding: minimal profile, first show prompt, skip. No taste questionnaire.

## Acceptance
Compare rendered desktop and mobile screenshots to reference compositions. Keep negative space and restrained hierarchy. Reference is not pixel-perfect approved final art; review with owner. Do not ship illustrative sample statistics as real.
