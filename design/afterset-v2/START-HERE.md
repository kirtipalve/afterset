# Canonical design — read first

The owner supplied the original approved Home screenshot again and rejected subsequent cinematic and pastel mockups. home-canonical.html recreates that original composition and supersedes reference.html for Home and shared visual styling. Earlier DESIGN.md rules remain only where consistent.

Open home-canonical.html in a browser. Reuse its actual CSS/layout rather than inventing another design.
- Near-black #111113 content, soft plum/amber gradient confined to top hero, fully faded before Coming up.
- 64px understated overlay-expand rail. Cream compact CTA aligned with date.
- Serif greeting only; sans-serif section titles and statistics.
- Three landscape upcoming artworks (1.88:1), text underneath, four smaller landscape recent artworks (2.15:1). No portrait thumbnails alongside text, no surrounding card borders.
- Sample artwork is illustrative. Use real artwork where available; retain accessible fallback.
- Preserve all production records: on mobile use horizontal scrolling or wrap, never hide a show just because the static reference does. Keep existing past-event confirmation and anniversary sections below the visible composition.
- Replace example anchors/buttons with actual routing/actions and use live data. Preserve auth/database, privacy, logging, existing routes. No merge into main.
- Render at desktop and mobile sizes and compare to canonical Home before further screens. Original screenshot is not yet stored as binary in repo. The recreated HTML has not been browser-verified.
- Other screen designs remain provisional pending owner review. Do not use earlier cinematic or pastel generated boards.
