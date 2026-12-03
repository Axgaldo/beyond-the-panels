# Sound Dimension audio assets

> Planning note: the full music strategy — licensing, AI-generated music,
> variants/stems and scale — lives in
> [`docs/MUSIC_PIPELINE.md`](../../docs/MUSIC_PIPELINE.md). Read it before adding a
> soundtrack or committing audio.
>
> Personal Marvel soundtrack recordings and effects may be used **locally** via
> the in-app library, but they cannot be committed or redistributed with the
> project unless you own the rights.

The app bundles **all 18 slots**: 12 music tracks and 6 ambience layers (see
[`CREDITS.md`](CREDITS.md)). A slot only falls back to Demo if its file is
missing or fails to load.

## Two ways to add audio

### 1. Add personal tracks inside the app

Open **Sound Dimension → Mis pistas** (or **Settings → Manage audio files**) and
select one or several files. They are stored in a separate IndexedDB library on
that browser/device, never uploaded, and can be selected in any preset. The
Sound page also lets you create presets and adjust each ambience layer.

You can still replace an included catalogue slot from the library's advanced
section. That replacement remains local to that device.

### 2. Bundle files with the repository

Drop licensed files into the following paths (the catalogue already points to
them):

```
public/audio/music/
  tension-unseen-pressure.mp3
  tension-blacksite.mp3
  drama-weight-of-worlds.mp3
  drama-distant-orbit.mp3
  comedy-cosmic-mishap.mp3
  comedy-starlight-farce.mp3
  epic-ascent-beyond.mp3
  epic-last-horizon.mp3
  mystery-glass-nebula.mp3
  mystery-signal-unknown.mp3
  adventure-vector-prime.mp3
  adventure-long-way-home.mp3

public/audio/ambience/
  rain.mp3
  fire.mp3
  wind.mp3
  forest.mp3
  city.mp3
  space.mp3
```

MP3 is the default in the catalogue, but an assigned local file (OGG, M4A, WAV,
WebM) works for any slot. If you change a bundled filename, update
`src/audio/catalog.ts`.

Audio files matching `public/audio/**/*.mp3|ogg|m4a|wav` are gitignored by
default so large assets are not committed accidentally. The current 18 bundled
files are already tracked; new files need an explicit licensing/redistribution
review and a credit entry before they are force-added.

The ignored `audio-working/` and `audio-raw/` folders contain source masters and
unselected candidates. They are not shipped or automatically visible in the
public app. Users may import personal files from their own device into the local
library; files with no redistribution rights must stay there.

## Asset requirements

- **Seamless loops.** Music and ambience loops should not contain silence at the
  start/end; the engine uses native `loop`.
- **Length.** Music 2–6 minutes; ambience 1–5 minutes.
- **Loudness.** Normalise to −16 LUFS integrated for music and −20 LUFS for
  ambience, true peak ≤ −1.5 dBTP, so the mixer does not need per-file gain
  correction.
- **Format.** MP3 (LAME 160 kbps music, 128 kbps ambience) at 44.1 kHz stereo.
  OGG Vorbis is acceptable but Safari support is inconsistent.
- **Size.** Avoid files over ~10 MB; the whole library should stay well under
  100 MB.
- **Attribution.** Record title, author, source URL, licence and any required
  credit in [`CREDITS.md`](CREDITS.md).

## Credits

Everything bundled is listed in [`CREDITS.md`](CREDITS.md), with the original file
name, author, title, source and duration. Add a row there whenever a slot changes.

> **AI music decision (2026-12-01):** the owner approved original music generated
> with Treblo and licensed Pixabay recordings. AI tracks are allowed only when the
> provider's plan grants downloads and commercial/redistribution rights, and they
> are credited as AI-generated. Do not use "in the style of" prompts that imitate
> a named artist or a protected theme.
