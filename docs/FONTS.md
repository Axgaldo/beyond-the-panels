# Fonts — Beyond the Panels

## Display: American Captain (Regular)

- **File:** `src/assets/fonts/AmericanCaptain.otf` (original name
  `AmericanCaptain-MdEY.otf`, supplied by the owner on 2026-12-06).
- **Family / style:** `American Captain`, Regular, upright. No italics, no
  synthetic oblique. **All display text is uppercase** via
  `text-transform: uppercase` on `.font-display` and `.sound-preset-name`:
  the lowercase accented glyphs (á, é, í, ó, ú, ñ) do not render reliably,
  while the uppercase ones (Á, É, Í, Ó, Ú, Ñ) do. The underlying strings are
  unchanged, so copy and screen readers still get normal casing.
- **Wiring:** `@font-face` in `src/styles/global.css` and the `--font-display`
  token. Vite fingerprints the file under `dist/assets/`, and Workbox precaches
  `.otf` (see `vite.config.ts`), so titles render offline after the first load.
- **Why:** it replaces Bangers, whose slanted, irregular lettering was hard to
  read on phones. American Captain is uniform and close to classic comic-logo
  lettering, which is the look the owner asked for.
- **Licence:** American Captain is by The Fontry; the freely distributed version
  is intended for personal use. This is a personal project, but verify the
  licence before any commercial redistribution and keep the original file name
  and provenance with the asset.

## UI: Inter Variable

- `@fontsource-variable/inter`, self-hosted, handles all interface text and
  numbers. The display face is never used for body copy.
