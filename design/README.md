# Design source

`figma-ui/` is the Figma Make export (a Vite + React prototype) that the app's UI is built from. It is kept for reference only: it is not built, installed or imported by the app, and it is excluded from `tsconfig.json`.

- Its stylesheet, `figma-ui/src/index.css`, was copied into `src/app/globals.css` with three changes: fonts come from the `geist` package, the sample photo is served from `public/images/contact-sheet.jpg`, and the prototype's page switcher was removed. App-specific additions are at the bottom of `globals.css`.
- Its screens (`App.tsx`, `ProductScreens.tsx`) were rebuilt as real routes wired to the data in `src/lib`.
- Left out on purpose: email-code sign-in (Google only), "See a sample profile" (the landing uses a static cover wall), and songs/setlists (Afterset logs shows and sets).
- `figma-ui/FIGMA-MAKE-NOTES.md` is Figma Make's own note for its editor (renamed from AGENTS.md so coding agents don't load it as instructions for this repo).

The previous UI (v1, the loud Wrapped-style version) is in `archive/v1-ui/` for reference.
