# Sound Dimension — redesign and handover

Last updated: 2026-12-03.

## Goal

Sound Dimension is a reading companion, not a mixer dashboard. The primary
interaction is selecting an atmosphere and continuing to read. Detailed mixing
is available when wanted, but should not dominate the first screen.

## Implemented in this pass

- Replaced the old stack of always-visible ambience tiles and track lists with a
  responsive, visual preset gallery. A preset card applies its music and ambience
  in one action.
- Added a compact now-playing strip with play/pause, mute and active ambience
  labels. The six detailed ambience sliders are no longer in the main page.
- Added a secondary mixer sheet for master/music/layer volume controls.
- Added a preset editor: rename a preset, change its description, choose any
  bundled or personal music track, choose ambience layers and set their levels.
- Added personal presets and persistent overrides for the six included presets.
  Custom presets can be deleted; an included preset can be restored to its
  original mix.
- Added batch import of personal music files. Each imported blob is stored once
  in the `localAudioTracks` IndexedDB table, and any number of presets can refer
  to its stable `local-audio:<uuid>` id.
- Kept existing `audioAssets` slot replacements working. The two concepts are
  separate: replacing one included slot is not the same as adding a reusable
  personal track.
- Clearing local audio also repairs preset references to deleted personal tracks:
  included presets fall back to their original track; personal presets become
  ambience-only if their selected music was deleted.
- Persisted personal presets, overrides and selected preset in `btp.audio`, with
  a Zustand v1→v2 migration that preserves existing volume/mute/mix preferences.
- Added Dexie schema v3 with a new table; existing slot-replacement records are
  not migrated or rewritten.
- Added a generation guard to preset application so rapid taps do not leave
  earlier asynchronous URL lookups applying stale ambience after a newer choice.
- Reused the project's original, abstract ambience illustrations for the cards.
  No Marvel art or downloaded cover art was added.
- Updated Spanish UI copy, README, audio instructions, credits notes,
  `MUSIC_PIPELINE.md` and `AGENTS.md`.

## Where things live

| Area | File |
| --- | --- |
| Preset and catalogue types/defaults | `src/audio/catalog.ts` |
| Preset list/resolve/deleted-track fallback | `src/audio/presetMix.ts` |
| UI and preset editor | `src/pages/SoundPage.tsx` |
| Mixer sheet | `src/audio/MixerSheet.tsx` |
| Local music import and slot replacement UI | `src/audio/AudioLibrary.tsx` |
| Audio engine and playback singleton | `src/audio/engine.ts` |
| Zustand audio state and persistence | `src/audio/store.ts` |
| Slot overrides and reusable local tracks | `src/audio/localLibrary.ts` |
| IndexedDB schema | `src/lib/db.ts` |
| Scene card styles | `src/styles/global.css` |
| Spanish UI strings | `src/i18n/messages/es.ts` |
| User-facing asset/licence guidance | `README.md`, `public/audio/README.md`, `public/audio/CREDITS.md`, `docs/MUSIC_PIPELINE.md` |

## Audio availability and rights

- The public app currently bundles **12 music tracks and 6 ambience loops**.
  These are the only tracks automatically available to every user.
- Additional files in the ignored `audio-working/` and `audio-raw/` folders are
  not published or automatically loaded into the catalogue. The app now allows
  a user to select multiple local files and use them in any preset, but that
  library is local to that browser/profile/device.
- There is intentionally no upload endpoint, server storage, cloud sync or
  cross-user sharing for personal audio. This protects privacy and avoids
  redistributing recordings without rights.
- Do not add a candidate to `public/audio/` merely because it exists locally.
  First confirm redistribution rights, source URL, attribution, loop quality and
  suitability. Personal Marvel recordings and unlicensed works stay local.
- Confirm the Treblo plan's redistribution terms before publishing any more
  generated tracks. The current public files and credits are documented in
  `public/audio/CREDITS.md`.

## Known limitations / follow-up

1. **Real-device QA remains.** Test Android Chrome and iOS Safari/PWA, including
   320×568, 390×844, touch target size, safe areas, keyboard/file-picker return,
   and the first playback gesture. Desktop Chrome was checked; no Android/iOS
   device was available, so mobile behavior has not been confirmed on-device.
2. **iOS first-gesture playback.** Audio URLs are resolved asynchronously before
   `HTMLAudioElement.play()`. The engine handles autoplay rejection, but whether a
   user gesture survives that async work needs testing on real Safari.
3. **Preset-cover art is a first pass.** Cards reuse abstract environment art;
   they are not yet bespoke illustrated “Noir City / Deep Space” scenes. If more
   art is commissioned/generated, keep it original, character-free and consistent
   with the app's flat visual system.
4. **No cloud-shared user catalogue.** Every reader imports their own files. To
   provide a shared public track catalogue, each asset needs distribution rights,
   a credit, catalogue metadata and a build/deploy; local `audio-working` files
   cannot simply be uploaded.
5. **Audio candidates need a decision.** Audit the contents of `audio-working/`
   and `audio-raw/` for rights, quality and loop suitability; only then add
   approved tracks to the catalogue. Existing 18 slots are the current baseline.
6. **No audio track preview in the editor.** The reader can apply a preset to
   listen; a dedicated preview affordance could be considered if choosing tracks
   becomes cumbersome.
7. **Mixer-sheet interaction still needs accessibility QA:** keyboard focus,
   screen-reader labels, reduced-motion behavior, and closing/restoring focus.
8. **Public audio budget:** bundled tracks total about 55 MB. Avoid adding every
   candidate without measuring the resulting app/repository size and checking
   Pages delivery.

## Verification checklist

Completed in this pass: `npm run typecheck`, `npm test` (51 tests),
`VITE_BASE='/beyond-the-panels/' npm run build`, and a desktop Chrome visual
spot-check at 945×860 (two-column gallery, no horizontal overflow or console
errors). Personal-file import/persistence and real mobile-device playback still
need hands-on QA.

Follow-up (2026-12-03, agent): a production-preview viewport check at 390×844
and 320×568 found no horizontal overflow, no clipped text and no nav overlap,
with fully Spanish copy. The inline "Añadir música a tus presets" link is only
~16 px tall (minor touch-target nit). On-device Android/iOS checks remain.

Run:

```powershell
npm run typecheck
npm test
$env:VITE_BASE='/beyond-the-panels/'; npm run build
```

For manual preview use the production build, not the dev server:

```powershell
$env:VITE_BASE='/beyond-the-panels/'; npm run preview
```

Then hard-reload or unregister the localhost service worker before judging new
styles (see `AGENTS.md` §18.7). Check:

- Apply each included preset; one music track and the expected ambience play.
- Edit a built-in preset, reload, and confirm the override remains; restore it.
- Import several personal tracks, assign one to two presets, reload and confirm it
  is stored once and both presets resolve it.
- Delete a personal track while referenced; presets fall back without a ghost id.
- Clear local audio in Settings; imported files disappear and presets remain safe.
- Switch presets quickly (A→B→C); C is the final applied mix.
- Navigate to Watcher and back; audio continues without restarting.
- At 320 px and 390 px wide, no horizontal overflow, clipped card text, or
  overlap with the mobile navigation/now-playing bar.

## Delegated review

DeepSeek V4.1 Flash reviewed the existing audio architecture before changes. Its
main warnings were addressed in this pass: separate storage for reusable tracks,
safe preset persistence/migration, local-track reference cleanup, compatibility
with custom track names, and a generation guard for fast preset changes. Its
real-device/iOS playback QA warnings remain pending.
