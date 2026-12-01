# Suno prompts — reading soundtrack

Copy-paste prompts for generating the Sound Dimension library in a music AI
(Suno, Udio, Stable Audio…). Read [`MUSIC_PIPELINE.md`](MUSIC_PIPELINE.md) first:
licensing, loop QA and the "no AI music" rule still apply.

**The soundtrack is background music for reading comics.** Every prompt says so,
because the model otherwise writes trailer music with big drops that fight the
page.

## Hard rules for every prompt

- **Instrumental only.** No lyrics, no lead vocals, no spoken word. Wordless
  choir is allowed at low level, never as a hook.
- **No names.** No composer, artist, band, film or character names. Describe the
  *qualities* instead (heroic brass, 6/8 ostinato, timpani).
- **No dynamics jumps.** No risers, no drops, no sudden hits, no long silences:
  the reader is concentrating.
- **Loopable.** Steady tempo, no intro/outro, no fade at the end.
- Keep the melody simple and repetitive; it must survive being ignored.
- Tracks of the same mood share **tempo and key**, so a `calm`/`rise`/`peak`
  variant (or the other track of the pair) crossfades cleanly.

## How to use Suno

1. **Custom mode**, **Instrumental ON**.
2. Paste the prompt in **Style of Music**. Leave the lyrics box with only
   `[Instrumental]`.
3. **Exclude styles:** `vocals, lyrics, rap, spoken word, EDM drop, riser,
   trailer hits, abrupt ending, fade out`.
4. Generate 4 takes. Keep the one with the flattest energy and no melody that
   grabs attention. Extend if under 90 s.
5. Export WAV/MP3 at the highest quality, then trim a loop on a bar line in
   Audacity/Reaper, add a 30–80 ms crossfade at the seam and listen to 10
   repetitions.
6. Master: music ≈ **−16 LUFS**, ambience ≈ **−20 LUFS**, true peak ≤ −1 dBTP.
7. Rename to the catalogue id, drop it at the path in `src/audio/catalog.ts` and
   record author, source, date and licence in `public/audio/README.md`.
8. **Check the licence for your plan before publishing.** Historically the paid
   plans granted commercial use and the free plan did not; terms change, so save
   a screenshot/PDF of the terms on the generation date.

### Verified on 2026-12-01

The Free plan is **not enough to ship audio**: 50 credits/day, no monthly song
downloads and **no commercial rights**. A test generation of the heroic fanfare
prompt returned two full `v6-mini` takes and two 1:00 `V6 PREVIEW` takes that
require an upgrade to complete. To obtain files and redistribution rights, the
Pro plan (or another provider with the same rights) is required; until then, the
results can only be listened to inside Suno.

## The hero theme (Avengers *feel*, original motif)

The original rule stands: no "in the style of" a protected theme, no quoting its
melody. What you *can* ask for is the heroic orchestral language — brass
fanfares, rising ostinato, timpani — with its own motif. Change the intervals on
purpose so it is clearly not the same tune.

These three are not in the catalogue yet; if you like them, add a `hero` mood or
use them as the app's signature theme with its own ids.

### Heroic main theme — "Assembly" (112 bpm, D major, 6/8)
```
instrumental heroic orchestral theme, 6/8, 112 bpm, D major, bold french horn
and trumpet fanfare over a rising eighth-note string ostinato, low brass pulse,
timpani and taiko, wordless choir pad far back in the mix, triumphant but
restrained, steady energy, no vocals, no lyrics, no trailer drops, seamless loop,
cinematic background music for reading comics
```

### Heroic build — "Assembly (Rise)" (112 bpm, D major, 6/8)
```
instrumental heroic orchestral build, 6/8, 112 bpm, D major, ostinato strings and
low brass growing in layers, snare and timpani entering gradually, brass melody
stated softly then doubled, no percussion solo, no risers, no climax drop,
continuous energy, no vocals, no lyrics, loopable, background music for reading
```

### Heroic aftermath — "Assembly (Aftermath)" (112 bpm, D major, 6/8)
```
instrumental quiet heroic orchestral piece, 6/8, 112 bpm, D major, solo horn
carrying a simple four-note motif, soft string pad, sparse timpani, distant
wordless choir, reflective and warm, very low dynamic range, no vocals, no
lyrics, seamless loop, background music for reading comics
```

## The twelve tracks

### Tension — 72 bpm, D minor

`tension-unseen-pressure` — **Unseen Pressure**
```
instrumental cinematic tension, 72 bpm, D minor, low string drone, sparse single
piano notes, slow heartbeat pulse, dark ambient pad, breathing dynamics, no
drums, suspenseful but calm, very low dynamic range, no vocals, no lyrics, no
risers, no sudden hits, seamless loop, background music for reading comics
```

`tension-blacksite` — **Blacksite**
```
instrumental cold tension underscore, 72 bpm, D minor, filtered sub-bass pulse,
metallic room tone, distant sonar ping, muted strings creeping underneath, sterile
and watchful, no drums, no vocals, no lyrics, no risers, very low dynamic range,
seamless loop, background music for reading comics
```

### Drama — 80 bpm, A minor

`drama-weight-of-worlds` — **The Weight of Worlds**
```
instrumental dramatic orchestral underscore, 80 bpm, A minor, sustained cello and
viola lines, soft piano arpeggio, low timpani rolls, restrained emotional swell,
no big climax, no vocals, no lyrics, steady energy, seamless loop, background
music for reading comics
```

`drama-distant-orbit` — **Distant Orbit**
```
instrumental contemplative orchestral underscore, 80 bpm, A minor, slow evolving
string pads, lone oboe line, wide reverb, gentle low pulses, weightless and
melancholic, no build, no vocals, no lyrics, very low dynamic range, seamless
loop, background music for reading comics
```

### Comedy — 104 bpm, F major

`comedy-cosmic-mishap` — **Cosmic Mishap**
```
instrumental playful comic underscore, 104 bpm, F major, pizzicato strings,
muted trumpet stabs, light brush drums, walking bass, quirky but subtle, no brass
fanfare, no vocals, no lyrics, no cartoon sound effects, steady groove,
loopable, background music for reading comics
```

`comedy-starlight-farce` — **Starlight Farce**
```
instrumental light comic underscore, 104 bpm, F major, bouncy bassoon and
clarinet figures, soft marimba, brushed kit, sneaky chromatic turns, charming not
silly, no vocals, no lyrics, no sound effects, steady groove, loopable,
background music for reading comics
```

### Epic — 96 bpm, E minor

`epic-ascent-beyond` — **Ascent Beyond**
```
instrumental epic orchestral underscore, 96 bpm, E minor, wide string ostinato,
low brass swells, taiko and floor toms, distant wordless choir, sense of scale
without a climax, no vocals, no lyrics, no trailer hits, no drops, continuous
energy, seamless loop, background music for reading comics
```

`epic-last-horizon` — **The Last Horizon**
```
instrumental broad epic underscore, 96 bpm, E minor, sunrise string chords, horn
call answered by low brass, steady timpani, shimmering high strings, hopeful and
vast, no climax, no vocals, no lyrics, no risers, continuous energy, seamless
loop, background music for reading comics
```

### Mystery — 66 bpm, C minor

`mystery-glass-nebula` — **Glass Nebula**
```
instrumental mysterious underscore, 66 bpm, C minor, muted vibraphone, bowed
double bass, soft brushed cymbals, ticking pulse, airy pad, curious and calm, no
melodrama, no vocals, no lyrics, very low dynamic range, seamless loop,
background music for reading comics
```

`mystery-signal-unknown` — **Signal Unknown**
```
instrumental investigative underscore, 66 bpm, C minor, radio-static texture,
sparse plucked synth, low clarinet, irregular soft pings, unsettled but quiet, no
drums, no vocals, no lyrics, no jump scares, very low dynamic range, seamless
loop, background music for reading comics
```

### Adventure — 110 bpm, G major

`adventure-vector-prime` — **Vector Prime**
```
instrumental adventurous orchestral underscore, 110 bpm, G major, rolling
sixteenth-note strings, warm brass motifs, hand percussion, open and optimistic,
no fanfare climax, no vocals, no lyrics, steady momentum, loopable, background
music for reading comics
```

`adventure-long-way-home` — **Long Way Home**
```
instrumental travelling orchestral underscore, 110 bpm, G major, acoustic guitar
and mandolin pattern under warm strings, soft frame drum, hopeful and unhurried,
no big ending, no vocals, no lyrics, steady momentum, loopable, background music
for reading comics
```

## The six ambience beds

AI is weaker at pure ambience than at music: it tends to sneak in pads and
melodies. If a take has any tonal content, use a **CC0 field recording** from
Freesound instead — cleaner, smaller and free. These prompts assume you still
want the AI route.

| Slot | Prompt |
| --- | --- |
| `ambience-rain` | `instrumental ambience, steady rain on a window, soft distant thunder rumble, warm room tone, no music, no melody, no voices, constant density, seamless loop, three minutes` |
| `ambience-fire` | `instrumental ambience, close crackling fireplace, gentle wood pops, low warm room tone, no music, no melody, no voices, constant density, seamless loop` |
| `ambience-wind` | `instrumental ambience, high lonely wind over an open plain, soft gusts, faint grass rustle, no music, no melody, no voices, steady, seamless loop` |
| `ambience-forest` | `instrumental ambience, night forest, distant crickets, light breeze in leaves, one far owl, no music, no melody, no voices, steady, seamless loop` |
| `ambience-city` | `instrumental ambience, distant city at night, low traffic hum, very soft far sirens, faint rain on pavement, no music, no melody, no voices, steady, seamless loop` |
| `ambience-space` | `instrumental ambience, deep space drone, sub-bass hum, slow metallic shimmer, weightless and cold, no rhythm, no melody, no voices, very low dynamic range, seamless loop` |

## Presets → tracks (current catalogue)

| Preset | Music | Layers |
| --- | --- | --- |
| Council of Worlds | The Weight of Worlds | Space 0.50 + Wind 0.30 |
| Storm at the Edge | Unseen Pressure | Rain 0.60 + Wind 0.25 |
| Campfire Interlude | Cosmic Mishap | Fire 0.60 + Forest 0.35 |
| Ascent | Ascent Beyond | Wind 0.40 + Space 0.35 |
| The Quiet Investigation | Glass Nebula | City 0.45 + Rain 0.40 |
| Far Frontier | Vector Prime | Forest 0.45 + Wind 0.30 |

## If a take is close but wrong

- Too busy → add `sparse arrangement, few instruments, lots of space`.
- Too epic → add `underscore, restrained, no climax, background level`.
- Melody too catchy → add `no lead melody, textural, repetitive figures`.
- Vocals appeared → regenerate; exclude `vocals, choir words, ad-libs`.
- It ends with a fade → regenerate; `no outro, no fade out, hard loop point`.
- Too short → **Extend** from the end, then trim a loop; never loop a fade.
