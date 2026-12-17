# Afterset Wrapped — Design decisions

This is a decision log for the Wrapped design review. **Approved** means the design direction was accepted, not that code or testing is complete.

## Approved

**Milestone (December 17, 2026): Wrapped slides 1–8 are finalized for V1.** The Wrapped year-selection card is also approved. This is a design/product sign-off, not a claim that implementation is complete. Slide 6 — Top Genres — is approved as a design; genre enrichment/implementation testing is tracked separately.

### 1. Wrapped year-selection card (Stats → Wrapped) — APPROVED

- **Visual direction:** Plum Nocturne — classy, cinematic, fashion-editorial.
- Background palette:
  - Ink navy-black `#10121B`
  - Dark plum `#282032`
  - Muted plum `#50304F`
  - Dusty mauve glow `#84647D`
  - Soft ivory text `#F4E9DF`
- Replace the bright saturated blue/teal gradient with soft, low-saturation plum/mauve lighting.
- Subtle diffused aura motion and very light film grain; dotted orbit motif should be thin and low-contrast.
- **Keep the existing layout, year, stats preview, Start Wrapped CTA and behaviour unchanged.**
- Scope: the year-selection **card only**, not the entire site or every slideshow background.

### 2. Wrapped slide 1 — Opening — APPROVED

- Selected year shown dynamically (e.g. **2026**).
- Main copy:
  - Eyebrow: **YOUR YEAR IN LIVE MUSIC**
  - Hero: **2026.**
  - Headline: **YOU WERE THERE.**
  - Subtitle: *Some years are remembered. Others are lived loud.*
- A dark Afterset base with drifting, animated aura lighting, teal/violet tones for opening.
- Simple cinematic sequence, about five seconds:
  1. Ambient aura begins.
  2. Eyebrow reveals horizontally.
  3. Year grows into view.
  4. Headline reveals with kinetic typography.
  5. Subtitle fades in and moves to total shows.
- No statistics revealed on the opening slide; Slide 2 handles attendance numbers.
- User can advance immediately. Respect reduced-motion and mobile readability.

### 3. Wrapped slide 2 — You Showed Up — APPROVED

- Main reveal: **YOU SHOWED UP.** followed by the dynamically calculated number of attended live music events, e.g. **24 TIMES.**
- Motion: count up to the total, enlarge the number, subtly pulse/light the background, then introduce a breakdown of concerts, DJ sets and festivals **only when event-type data supports it reliably**.
- Keep the animated adaptive aura and selected Wrapped typography; maintain readability and mobile-safe composition.
- Count a festival as one primary event, not one event plus each individual festival set. Never fabricate breakdown values.
- This records approval of the previously discussed Slide 2 concept; no further design changes requested.

### 4. Wrapped slide 3 — Year in the Crowd — APPROVED / FINALIZED

- **Aesthetic:** muted colour film photographs in a pitch-black (`#000000`) contact-sheet frame; dark cinematic editorial archive.
- **Layout:** tightly spaced, consistently cropped photograph tiles (typically 9–12 when available), narrow black gutters, subtle film perforations and understated frame-number/date labels. Keep existing headline **“2026, IN THE CROWD.”** and the dynamic supporting line **“[X] SHOWS. COUNTLESS MEMORIES.”**
- **Colour treatment:** non-destructive and consistent across photos. Reduce saturation approximately 15–20%, gently lift shadows, soften harsh highlights, subtly warm midtones while preserving authentic blue/purple/pink stage lighting, and add very restrained analogue grain. Avoid monochrome, sepia, crushed blacks and exaggerated filters.
- **Animation:** photographs appear sequentially to fill the contact sheet, followed by a brief completed composition. Maintain existing slideshow controls.
- **Data:** only the user's actual diary photos for the selected year; favour coverage across distinct events, no stock photos, no empty placeholders, skip when none exist.
- **Export:** preserve 9:16 Instagram Story composition and applied film treatment; never alter original uploaded files.
- **Scope:** the photographed contact sheet only. The user reviewed the screenshot and expressly finalized this slide. No further design iteration requested.

### 5. Wrapped slide 4 — Year in Fits — APPROVED / FINALIZED

- **Look:** minimal fashion-editorial portfolio, inspired by the user's reference.
- Full-slide **pure white** (`#FFFFFF`) canvas, including outside the photo grid; no aura or gradients.
- Small, equally sized **3:4 portrait photos** in a centered, evenly spaced three-column grid, with generous white space; no Polaroid borders, shadows, or decorative frames.
- **Full black-and-white treatment** on all displayed Fit Check images, consistent clean editorial contrast while preserving clothing and face detail; do not modify originals.
- Minimal black type, dynamic year, discreet `AFTERSET / 2026` masthead and small image sequence numbers (`01`, `02` etc.). **No artist or concert labels** under individual images.
- Subtle sequential photo fade-in; only real diary Fit Check uploads; preserve existing optional-slide eligibility and 9:16 export.
- User explicitly chose black and white and moved to the next slide; final visual direction locked.

### 6. Wrapped slide 5 — Your Top Artists — APPROVED / FINALIZED

- Keep the existing typography-only **festival lineup poster** visual and sequential artist-name reveal.
- Rank strictly by the **number of confirmed live artist performances attended** within the selected year. Do not rank by popularity or arbitrary insertion order.
- Higher-frequency artists receive greater typographic prominence; **tied artists receive equal-sized, equally prominent typography**. Sort ties alphabetically for determinism.
- If all artists were seen once, give all artists **equal billing**; do not fabricate a headliner.
- **Overflow V1:** show at most 20 artist names, followed by `+ X MORE ARTISTS` for any omitted names. No pagination for V1. Show the true total unique-artist count; prevent clipping/truncation.
- Festivals: only confirmed attended artist sets count, **never** every act on the advertised festival lineup. The implementation details for festival lineup autofill/attended-set logging remain parked.
- Maintain 9:16 export readability and current navigation. **Scope: Slide 5 only.**

### 7. Former slide 6 — New Discoveries — REMOVED FROM V1

- User approved removing the first-time-artist discoveries slide because for many concertgoers most artists are first-time live experiences, making it repetitive after the artist lineup.
- Remove it from playback, navigation, progress, transitions and slide-specific export.
- **Preserve** discovery-related underlying artist data and Music DNA exploration calculations.
- Remaining slides are automatically renumbered. **Top Genres becomes slide 6.**
- Approval is a product decision; actual code removal/testing remains an implementation task.

### Wrapped slide 7 — Where Music Took You — APPROVED / FINALIZED

- **Keep the current implemented slide exactly as it is.** The user explicitly said the current design is perfect; do not replace it with the proposed airline route-map or travel-magazine concepts.
- Content remains the selected year's documented live-music locations: city and country counts, places visited, and any existing reliably calculated travel highlight.
- Preserve existing layout, styling, animation, responsive behavior, and export. Only revisit for genuine bugs or data accuracy.
- Design sign-off only; this does not assert that all implementation testing has passed.

### Former slide 8 — Festival Season / Wristbands — DEFERRED FROM V1

- User decided this slide is **not relevant for now**. Skip it in the V1 Wrapped slideshow review and remove it from V1 playback if present.
- Preserve festival attendance data and the lifetime Festival Wristbands collection in Profile. This decision concerns only the annual Wrapped slide.
- Renumber following Wrapped slides automatically; **Busiest Month becomes slide 8**.
- Revisit only if the user wants to add this slide in a future version.

### Wrapped slide 6 — Your Top Genres — APPROVED / FINALIZED

- **Visual design:** white-and-red Swiss/editorial ranked list; warm paper-white background (`#F8F7F3`), deep red typography (`#B3262E`), generous spacing and thin editorial divider lines. Entire slide is light, with no aura, photographic background or decorative graphics.
- **Content:** `AFTERSET / {YEAR}`, `YOUR TOP GENRES`, and up to five genre names with ranks (`01`–`05`); no descriptions, percentages or artist lists.
- **Ranking:** number of confirmed attended artist performances in the selected year, grouped by normalized primary genre; descending count, alphabetical ties. Show fewer than five when appropriate and never fabricate genres for missing metadata.
- **Motion:** simple sequential rank reveal, from #5 toward #1, ending with the complete list.
- **Implementation:** this slide was not originally present; create and integrate it with navigation, timing, and 9:16 export. Genre lookup/enrichment (MusicBrainz primary, Last.fm potential fallback) and reliable artist matching require engineering validation separately from design approval.
- User expressly finalized Slide 6 on December 17, 2026. Avoid further aesthetic iteration for V1 unless genuine functional or data accuracy issues appear.

### Wrapped slide 8 — Your Busiest Month — APPROVED / FINALIZED

- User confirmed Slide 8 finalized for V1.
- Preserve the current implemented design and behavior. No new design specifics were provided; do not infer or introduce redesign requirements.
- The previous Festival Season / Wristbands Wrapped slide is deferred and is not this slide.
- Revisit only for bugs or data accuracy.

## Outstanding decisions

### Festival artist population and attended-set logging — PARKED

- Desired UX: when logging a festival, prepopulate its **scheduled lineup** (artist names, ideally for the correct year/day) from a reliable external source when available, rather than requiring the user to type every artist.
- The user should be able to **select only the sets/artists they actually attended**; the published festival lineup must **never automatically be treated as artists seen live**.
- Festival logging should still work if artist lineup lookup fails, including the ability to leave attended artists unrecorded and add them later.
- Outstanding implementation/product choices: lineup data source and coverage/licensing; matching festival edition/year/day; artist deduplication and missing lineup fallback; exact selection UX; multiple distinct sets by the same artist; how unknown/unrecorded attended sets affect Wrapped.
- **Status: not finalized.** Do not implement speculative lineup automation or count unconfirmed performers in rankings until resolved.

## Process

Review remaining slides one by one. Prioritise shipping a functional, accurate, visually good V1 rather than endless polish. The Wrapped year-selection card and slides 1–7 are finalized as **design decisions**; implementation and testing status are separate.
