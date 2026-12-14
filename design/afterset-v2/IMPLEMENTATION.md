# Implementation workflow

Read DESIGN.md and open reference.html locally. Treat the mockup as composition guidance; production must reuse existing data and components. Do not copy demo HTML into application routes.

1. Inspect current branch, existing Shell, ui, globals.css, Home and route components. The first rail code commit is unstyled and untested.
2. Implement design tokens, desktop rail, mobile nav, artwork hierarchy, landing and Home first. Run app and capture desktop 1440px and mobile 390px screenshots. Compare with reference. Stop for visual approval.
3. Implement onboarding, quick logging and unified Diary; preserve festival sets, manual fallback, existing entries, deep links and privacy.
4. Implement Music DNA, detailed stats, annual/lifetime Wrapped and profile/share cards. Use real computed values, explicit scoring rules and insufficient-data states.
5. Run typecheck, production build, seed verification and manual keyboard/reduced-motion/responsive QA. Commit milestones separately.

Do not touch authentication/database integration (separate branch), main, or introduce social feeds, native app, new catalogue integrations or bulk imports. No fake official artwork, no unlicensed music. If licensed audio is unavailable, leave sound off and document dependency. No merge without approval.

Visual review checklist: no wide permanent sidebar; no duplicate Home CTA; no bright yellow dashboard theme; no giant bordered cards; no fake statistics; no layout shift on rail expansion; no horizontal mobile overflow. Preserve working navigation, logging, data and privacy.
