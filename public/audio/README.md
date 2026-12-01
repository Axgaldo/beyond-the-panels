# Sound Dimension audio assets

> Planning note: the full music strategy — licensing, AI-generated music,
> variants/stems and scale — lives in
> [`docs/MUSIC_PIPELINE.md`](../../docs/MUSIC_PIPELINE.md). Read it before adding a
> soundtrack or committing audio.
>
> Personal Marvel soundtrack recordings and effects may be used **locally** via
> the in-app library, but they cannot be committed or redistributed with the
> project unless you own the rights.

The app ships **without audio files** so that every track can be licensed and
credited properly. The interface, mixer, crossfades and local-file workflow are
fully functional without them.

## Two ways to add audio

### 1. Assign files inside the app (recommended while prototyping)

Open **Sound Dimension → Set up audio** (or **Settings → Manage audio files**) and
choose a local file for any slot. Files are stored in **IndexedDB on that device
only** and never uploaded. They survive reloads in the same browser.

Use this to try the mix with your own collection before committing assets.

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
default so large assets are not committed accidentally. Remove that rule (or
force-add a file) when the licensed assets are ready, and record the licence and
attribution in this file.

## Asset requirements

- **Seamless loops.** Music and ambience loops should not contain silence at the
  start/end; the engine uses native `loop`.
- **Length.** Music 2–6 minutes; ambience 1–5 minutes.
- **Loudness.** Normalise roughly to −16 LUFS integrated, peak ≤ −1 dBTP, so the
  mixer does not need per-file gain correction.
- **Format.** MP3 192–320 kbps for size, or OGG Vorbis. Avoid files over ~15 MB.
- **Attribution.** Record title, author, source URL, licence and any required
  credit below.

## Credits

Add a row for every bundled file:

| Slot | Title | Author | Source | Licence |
| --- | --- | --- | --- | --- |
| _none yet_ | | | | |

> Do not generate music with AI for this project. Use properly licensed music
> and sound recordings, and keep the licence proof with the repository.
