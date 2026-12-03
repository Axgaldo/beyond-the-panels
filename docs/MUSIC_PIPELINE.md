# Music & soundscape strategy

**Status: decided and implemented (2026-12-01).** The owner changed the original
"no AI-generated music" rule and approved a mixed library: licensed Pixabay
recordings plus original tracks generated with Treblo. All eighteen slots are
bundled; see [`../public/audio/CREDITS.md`](../public/audio/CREDITS.md).

The original brief for Beyond the Panels said:

> Use appropriately licensed music and sound assets. Do not generate music with AI.

The AI rule was replaced by the decision above; licensing and redistribution
checks still apply to every file. Do not add a track without recording its
author, source, licence and date here or in the credits file.

## 1. Goal

A **pre-rendered, continuous soundtrack library** for reading comics:

- six moods: tension, drama, comedy, epic, mystery, adventure;
- six ambience beds: rain, fire, wind, forest, city, outer space;
- music and ambience can be layered, with independent volumes;
- music changes use the existing 2.8 s crossfade;
- loops are seamless and the app keeps playing across navigation;
- no on-demand generation at runtime;
- every asset has a known licence and is safe to redistribute with the repository
  (or, for personal Marvel tracks, stays local only).

The app deliberately has **no runtime music-generation dependency**. A song is
produced, reviewed and shipped like any other asset.

## 2. What “variations in tone” means here

There are two practical designs. Do not mix them until the first one works.

### A. Pre-rendered intensity variants (recommended first)

For each track, render 2–3 complete loops with the same tempo/key:

| Variant | Use |
| --- | --- |
| `calm` | dialogue, investigation, low action |
| `rise` | discovery, confrontation building |
| `peak` | action, revelation, climax |

The current engine can treat each variant as a normal track and crossfade between
them. This is simple, predictable on mobile and has no extra runtime complexity.
It costs more storage than one loop.

### B. Stems (later, only if the library is final)

Render stems such as `drums`, `bass`, `pads`, `melody`, `texture` and mix them in
the browser. Stems allow arbitrary transitions but multiply file count, memory and
asset size, and require a more complex engine. The current two-deck music mixer
does not need stems to deliver the desired experience.

**Decision:** start with variants A; only add stems if the pilot proves that the
musical result is insufficient.

### Ambience

Ambience should be long, seamless environmental loops, not one-shot sound effects.
Rain, fire, wind and forest benefit from layered recordings with no audible
period. Keep a subtle variation cycle (30–90 s) and trim around the loop point.

## 3. Asset specification

### Master files (kept by the author, not necessarily committed)

- 48 kHz / 24-bit WAV, stereo.
- No clipping; peak ≤ −1 dBTP.
- Music integrated loudness around **−16 LUFS**; ambience around **−20 LUFS**.
- Loop must be musically seamless. Do not put a fade-out at the end unless the
  loop is designed to restart there.
- Document BPM, key, duration and loop start/end in the manifest.
- Keep the project/DAW session or generation source for future edits.

### Shipped files

- OGG Vorbis (preferred) or MP3, 160–192 kbps, or M4A/AAC where appropriate.
- 60–120 s loops are enough for reading; longer is usually unnecessary.
- Target ≤ 8 MB per music loop and ≤ 4 MB per ambience loop.
- No audio is precached by the service worker. It streams on demand.
- Name files with stable ids, e.g. `tension-unseen-pressure-calm.ogg`.
- Record title, author, source and licence in `public/audio/README.md`.

### Size budget (rough)

90-second stereo OGG at 160 kbps ≈ 1.8 MB.

- 12 tracks × 1 variant = ~22 MB
- 12 tracks × 3 variants = ~65 MB
- 6 ambience loops = ~11 MB
- total for the full 3-variant library ≈ 75–90 MB

GitHub Pages has a recommended published-site limit around 1 GB and a 100 MB
per-file limit. Keep the audio target well under that, because the repository also
contains the app, images and history. If the library grows beyond a reasonable
repo size, do not use Git LFS for Pages; move audio to a licensed CDN or keep the
larger personal collection in the in-app local library.

## 4. Licensing — the hard part

### Marvel soundtracks and effects

Your personal collection of Marvel soundtrack cues and Marvel-adjacent effects is
fine for **local personal use** in the app (the in-app library stores files in
IndexedDB and never uploads them). It is **not** fine to commit those recordings,
publish them on GitHub Pages, or redistribute them with the project. That would
require rights you almost certainly do not have.

Do not use:

- existing Marvel score recordings, themes or trailers;
- covers/remixes of protected themes;
- “in the style of [artist/composer]” prompts or voice clones;
- Marvel character names or logos in generated cover art.

### Licensed / commissioned human music

Safest route for a public release:

- library music with an explicit commercial + redistribution licence;
- a commissioned composer with a written licence covering web distribution;
- Creative Commons audio whose licence allows redistribution and adaptation (CC0,
  CC BY with attribution, etc.).

Keep the licence text, invoice/receipt, source URL and required attribution next to
the asset. Record it in `public/audio/README.md`.

### AI-generated music

Possible only with a specialist music-generation service or a locally hosted music
model. **The OpenCode Go models exposed in this environment are chat and image
models; they do not synthesize audio.** LLM APIs cannot produce the soundtrack.

If AI music is chosen, require all of the following before shipping:

1. A provider whose terms allow **commercial use and redistribution of the audio
   as part of a website/app**, not only personal listening.
2. Written confirmation that generated tracks can be committed and served from
   GitHub Pages.
3. No output that imitates a named artist, existing Marvel cue or copyrighted
   melody.
4. A saved copy/PDF/screenshot of the terms at the generation date.
5. A human quality-control pass for loops, loudness, artefacts, vocals/lyrics and
   accidental recognisable material.
6. Attribution if the provider requires it; otherwise an honest “original score
   generated with X under Y terms” credit.

Without 1–3, the generated files stay local-only, exactly like personal Marvel
tracks.

### Personal local files

Sound Dimension supports two local-only uses:

1. Replace one bundled catalogue slot (legacy per-slot override).
2. Add reusable personal tracks to the separate IndexedDB library and select any
   of them in any saved preset.

The second path avoids duplicating the same file for each preset. Both paths stay
in the current browser/device: they never enter the repo, are never uploaded, and
are removed by Settings → clear local audio. This is the right place for Marvel
soundtracks, test tracks and experiments that cannot be redistributed.

## 5. Production pipeline

### Phase 0 — decision

- [x] Owner decides whether the "no AI-generated music" rule changes. **Changed**
      2026-12-01: AI-generated tracks are allowed.
- [x] Choose the source: licensed Pixabay recordings plus original Treblo tracks.
- [x] Approve the exact licence and redistribution model: Pixabay Content License
      and the owner's Treblo plan; credits recorded per file.
- [x] Record the decision in this document, `public/audio/CREDITS.md` and
      `AGENTS.md`.

### Phase 1 — creative brief per track

Copy-paste Suno/Udio prompts for each mood and ambience bed live in
[`MUSIC_PROMPTS.md`](MUSIC_PROMPTS.md); adapt the text there instead of writing
new prompts from scratch.

- mood and intended reading moment;
- instrumentation and references **described as qualities**, not artist names;
- BPM, key, energy arc, loop length;
- whether it needs calm/rise/peak variants;
- cover/credit requirements.

### Phase 2 — generate or record

- produce a full-length source with headroom;
- keep prompts/session files/receipts;
- do not publish raw provider output before QC.

### Phase 3 — edit and loop

- choose an exact loop region;
- remove silence and one-shot tails at the loop boundary;
- test 10+ repetitions with headphones and phone speaker;
- render `calm`/`rise`/`peak` variants at the same tempo/key if used;
- ensure transitions between variants crossfade musically.

### Phase 4 — master and encode

- normalize to the loudness targets;
- check true peak;
- encode OGG/MP3;
- verify the encoded file loops as cleanly as the WAV;
- log BPM, key, duration, loop points, loudness and file size.

### Phase 5 — metadata and integration

Add an entry to the catalogue or a manifest, for example:

```json
{
  "id": "tension-unseen-pressure",
  "title": "Unseen Pressure",
  "mood": "tension",
  "bpm": 72,
  "key": "D minor",
  "variants": [
    { "id": "calm", "file": "audio/music/tension-unseen-pressure-calm.ogg", "energy": 1 },
    { "id": "rise", "file": "audio/music/tension-unseen-pressure-rise.ogg", "energy": 2 },
    { "id": "peak", "file": "audio/music/tension-unseen-pressure-peak.ogg", "energy": 3 }
  ],
  "licence": {
    "type": "commissioned",
    "holder": "...",
    "redistribution": true,
    "credit": "..."
  }
}
```

The current `MusicTrack` type has one file. Supporting variants requires a small
catalogue/type extension and a variant selector in the player; the existing
two-deck crossfade engine can play a variant as a normal track. No runtime
generation is needed.

### Phase 6 — QA checklist

- [ ] Loop is seamless on phone speaker and headphones.
- [ ] No audible gap, click, vocal or accidental copyrighted melody.
- [ ] Mix sits under dialogue and ambience.
- [ ] Crossfade between variants feels intentional.
- [ ] File size and total library budget are acceptable.
- [ ] Licence, source, author and credit are recorded.
- [ ] Audio is not included in the PWA precache.
- [ ] The app works without audio when files are missing (Demo states).

## 6. App changes required for variants

1. Extend `MusicTrack` with `variants` (or a separate `TrackVariant`) and a
   `defaultVariant`.
2. Add a compact intensity selector to the player/mixer (Calm / Rise / Peak), not
   to every panel.
3. Map a selected preset to a default variant.
4. Persist the chosen variant per track in `btp.audio`.
5. Keep `AudioEngine` as the single crossfade mechanism; do not add a second audio
   engine.
6. Do not precache audio; keep the existing `globIgnores: ['audio/**']` behaviour.
7. If stems are added later, treat them as synchronized loops with a shared clock
   and a separate mixer, and test CPU/memory on mobile first.

Until reviewed calm/rise/peak variant files exist, **do not implement variant
UI**; a track picker and personal presets are not intensity variants.

## 7. Scaling

Recommended order:

1. Pilot one mood and two ambience beds (one variant each) to prove licensing and
   loop quality.
2. Add calm/rise/peak variants to the pilot tracks and test transitions.
3. Expand to all six moods, one variant each.
4. Add variants only where they materially improve reading scenes.
5. Keep the in-app local library for personal/unlicensed experiments.
6. Revisit stems only if variants are too coarse.

Do not build an adaptive “AI conductor” that generates or recombines music at
runtime. It increases cost, latency, licensing exposure and mobile risk. The
soundscape should be a curated, offline-capable album that the reader controls.

## 8. Current operational checklist

- [x] AI-generated music is allowed under the owner-approved Treblo plan, subject
      to its terms being verified and credits being recorded.
- [x] The public catalogue is a mixed library of Pixabay recordings and original
      Treblo tracks; exact entries are in `public/audio/CREDITS.md`.
- [x] Personal/unlicensed tracks are available through the device-local library,
      not through the public catalogue.
- [ ] Before publishing any additional downloaded candidate, verify redistribution
      rights, source page, audio quality and loop suitability; add its credit.
- [ ] Consider intensity variants only after the current single-track presets have
      been tested in real reading sessions.

The app's preset gallery, local reusable track library and editor are documented
in [`SOUND_REDESIGN.md`](SOUND_REDESIGN.md). Update this file and `AGENTS.md`
whenever the asset/licence decision changes.
