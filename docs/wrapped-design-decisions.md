# Afterset Wrapped — Design decisions

This is a decision log for the Wrapped design review. **Approved** means the design direction was accepted, not that code or testing is complete.

## Approved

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

## Process

Review remaining slides one by one. Prioritise shipping a functional, accurate, visually good V1 rather than endless polish. The two items above are approved as **design decisions**; implementation and testing status are separate.
