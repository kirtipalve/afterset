# Afterset React export

This export combines the ten selected Figma frames into responsive React + TypeScript views. Home and Diary adapt to the viewport; the first visit to Home plays the arrival sequence. No router or motion package is required.

## Add it to an existing app

1. Copy `src/App.tsx` into your app as `Afterset.tsx`.
2. Copy `src/index.css` and `src/afterset-motion.css` into the same directory. Use Tailwind CSS v4 to compile `index.css`, merge its theme and font faces into your existing Tailwind entrypoint, and make sure Tailwind scans `Afterset.tsx`.
3. Copy `public/assets/` into your public directory. If your deployment serves the files elsewhere, pass `assetPathPrefix`. Artwork supplied in show records may also use absolute URLs.
4. Import the default component and render it:

```tsx
import Afterset from './Afterset'
import './index.css'

export default function MusicDiaryRoute() {
  return <Afterset initialScreen="diary" initialDiaryView="grid" />
}
```

Use `initialScreen="landing"` to start at the sign-in flow, or `"home"` to open the dashboard. Set `initialDiaryView="calendar"` to open Diary in its calendar view.

## Connect your app

- Pass `initialShows` (`AftersetShow[]`) and `initialName` to populate the component. Initial props are read on mount. Without them, the component uses the Figma sample records and lifetime counts.
- Use `onGoogleSignIn` to call your existing authentication flow. The built-in preview does not connect to Google or create an account.
- Use `onShowsChange` and `onDisplayNameChange` to save changes through your own app. Use `onNavigate` to observe screen changes. The export has no backend; preview changes and lists are session-only.
- Pass `ambientAudioSrc` to attach a soundtrack to the landing-page toggle. No audio file was included in the selected frames.

The show, filter, and navigation destinations that were not selected in Figma use simple functional preview states, not reconstructions of unselected designs.
