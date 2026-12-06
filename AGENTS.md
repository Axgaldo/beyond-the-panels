# AGENTS.md — Beyond the Panels

> Read this before touching the code. It is the working memory of the project:
> architecture, decisions, status, limitations and the constraints that must not
> be broken. Last updated: 2026-12-03, night (comic library shipped — see §20.4).

## 1. What this is

**Beyond the Panels** is an installable web app that accompanies people while
they read Marvel comics. It has two experiences and one hard promise:

1. **Sound Dimension** — a continuous, layered ambient music engine (music moods
   + environment layers) that keeps playing across navigation.
2. **The Watcher** — a multimodal assistant (Quick Translate + Ask) built on
   Cloudflare Workers AI: **Llama 4 Scout** for image turns and **Mistral Small
   3.1** for text, reachable only through a Cloudflare Worker.
3. **No spoilers** — the Watcher never assumes the comic, issue, volume, page or
   reading progress, and never reveals events beyond what the reader has
   confirmed. This is enforced by backend gates, not only by a prompt.

The visual language is a **clean comic / multiverse** system: deep ink background,
soft 1px panel outlines, restrained halftone-free surfaces, American Captain
display type and yellow/pink accents. The Watcher carries the cosmic dimension (eye sigil,
indigo surface, speech-bubble cards); the rest of the app stays quiet. It is not
a dashboard and not a generic chatbot. No Marvel artwork, logos or copyrighted
UI assets are used.

**The idea, in the owner's words (2026-12-02):** a friendly, low-friction
companion for reading comics. You put on ambient music, you photograph the page
in your hands, and you chat **in Spanish** — translate it, ask anything about
it. The chat is the product; the page is only context. Zero forms, zero jargon,
zero dashboards in the reader's face. Earlier iterations drifted into mode
switches, session forms and developer settings in the main flow, and the owner
rejected that direction; when in doubt, simplify and move work out of the
reader's way.

## 2. Status at a glance

- Version: `2.3.1`.
- Frontend: functional, responsive, PWA-ready, builds successfully; live on
  GitHub Pages at <https://axgaldo.github.io/beyond-the-panels/> (Pages source:
  GitHub Actions; repository variable `VITE_WATCHER_API_URL` set; deployment #2
  succeeded with the backend baked in).
- Worker: **live** at
  <https://beyond-the-panels-ai.axgaldo.workers.dev> with the Workers AI binding.
  Meta Llama licence accepted for the account. CORS restricted to
  `https://axgaldo.github.io` plus local dev (`ALLOW_GITHUB_PAGES=false`).
  `wrangler deploy` and `/v1/health` verified; live translation and Ask requests
  have been exercised against the real model.
- Latest local changes (unified Watcher workspace, simplified layout, compact
  translation prompt, selective image reuse and timing instrumentation) are
  **committed locally but not pushed**; the developer pushes with GitHub Desktop.
  Pages currently serves the previous commit until that push; the Worker is
  already live with the latest backend.
- **Pending local commit (not yet pushed):** README badges (version, live, Pages
  build, licence, PWA), Settings links to the repository and GitHub profile, the
  build version injected from `package.json` (`__APP_VERSION__` →
  `src/lib/appInfo.ts`), and `docs/MUSIC_PIPELINE.md`.
- **Mobile Home pass (2026-12-03, night):** version is now `2.1.0` and every
  commit must bump it (§16). The real overflow was a long conversation title in
  "Chats recientes": the route wrapper is a column flex, so the page root grew to
  its min-content width and pushed the 412 px page to ~526 px (cards cut, fixed
  tab bar off screen). Root fix: `.page-enter > *` gets `min-width: 0`, the Home
  root is `w-full min-w-0`, and the Usage grid items are `min-w-0` (it had the
  same overflow at 360 px). On phones the Home portal cards are now short
  horizontal rows (icon, title, two-line summary, arrow) instead of two 188 px
  artworks, so the cards + recent chats + tab bar fit on one screen at 412×915
  and 360×740. `html`/`body` clip horizontal overflow (`overflow-x: clip`, no
  scroll container), `text-size-adjust` is pinned and `touch-action:
  manipulation` removes accidental double-tap zoom while keeping pinch zoom.
- **Translation card scroll fix (2026-12-06):** the translation result moved
  from a `shrink-0` panel above the thread into the top of the scrollable thread
  (and opening it scrolls the thread to the top). On a phone a 14-bubble
  translation used to render 2,275 px tall, collapsing the thread to 2 px and
  pushing the composer, the bottom nav and the last bubbles off screen. Now the
  thread scrolls, the composer stays pinned and every bubble is reachable.
- **Cloud sync fix (2026-12-06):** the account sync is now automatic (on
  sign-in/restore and when the app returns to the foreground or online,
  throttled to 5 minutes) and runs through `src/cloud/syncAll.ts`, which
  isolates library, conversations and presets so one failure no longer discards
  the others. The generic "siempre da error" had two causes: the old action
  aborted on the first throw, and `setDoc` rejected the form's `undefined`
  optional comic fields. Fixed with `initializeFirestore({
  ignoreUndefinedProperties: true })` plus a JSON sanitiser for library writes;
  cover uploads are best-effort. The Firebase SDK still loads only when a
  persisted session exists (`hasPersistedFirebaseSession`), so anonymous
  launches stay fast. Settings keeps a manual "Sincronizar todo" and now shows
  the actionable error (rules/session/offline/quota).
- **Add-page camera fix (2026-12-06):** with a page already attached, the +
  action and the composer paperclip used to jump straight to the gallery. They
  now open a chooser with **Hacer foto** as the primary action (camera capture)
  and **Elegir de la galería** second; the empty-state panel still exposes both.
- **Display font (2026-12-06):** titles and the brand now use **American
  Captain** (Regular, upright), self-hosted from
  `src/assets/fonts/AmericanCaptain.otf` and precached by the service worker;
  `@fontsource/bangers` was removed. The rest of the UI stays Inter. Every
  display-font text is forced uppercase because the font's lowercase accented
  glyphs render badly. See `docs/FONTS.md`.
- **Sound simplification (2026-12-06):** the preset gallery is now a two-column
  grid of square tiles with only artwork + title (2 per row on phones, 3–4 on
  larger screens); the page title is the only header, with no subtitle or
  "Presets" heading. Titles are 17–20 px with extra tracking, wrap to two lines,
  and the editor caps preset names at 26 characters (longest included name).
  The "Ambiente" label, description, track line, play chip and per-card pencil
  are gone; creating and editing live in the bottom actions. **Editar presets**
  lists the reader's order with up/down arrows; the order is persisted in
  `btp.audio` and synced as part of the preset document. Tapping a tile runs
  `togglePreset` (start, or stop music + all layers), which fixes scenes that
  left ambience sounding after the music stopped. The bottom bar shows the
  preset name and opens `MixPeek`, a compact sheet with only the current
  music/layers, per-sound play/pause and volume; bar pause pauses the whole mix
  and resumes the preset. Square `-tile.webp` art (640 px) is generated by
  `npm run art:presets`.
- **Direction change (2026-12-02, evening):** the owner wants the app
  **exclusively in Spanish** (UI, chatbot answers, store copy — §18) and
  user-friendliness as the top priority. A live audit on the production build
  reproduced bugs A and E and found new verified bugs (§18.3): a mojibake regex
  that stops accented Spanish visual questions from ever sending the image,
  English strings injected server-side into answers, and a reading session
  shared across all conversations. §18.6 supersedes the order in §17.5.
- Visual direction: flat comic minimalism. Soft 1px panel borders, 16–18px radii,
  no textures, no sunbursts, no stacked decorations. American Captain is used
  only for display headings; Inter handles all UI. Yellow and pink are the only
  loud accents.
- The Watcher is one workspace. A page is optional: general questions work
  without one, and the chat is saved automatically. **Conversations have their own
  history**: a Chats button lists them, created and titled from the first message,
  switchable and deletable; the old per-session chats are migrated on first load.
  **Contexto is the default**: background knowledge is allowed, future plot stays
  blocked. The Reading page is removed (`/reading` redirects to `/watcher`); the
  reading session is now an internal record, not a form.
- Models are routed by input: **Llama 4 Scout** for anything with an image,
  **Mistral Small 3.1** for text. Translation runs Scout for OCR and a cheap
  Mistral pass for natural language. A warm-up call fires when the Watcher mounts.
- Sound Dimension is a **preset-first reading companion**: a two-column gallery
  of square scene tiles (three or four on larger screens) showing only artwork
  and title. Tapping a tile starts its whole mix; tapping it again stops music
  and every ambience layer. Editing and creating presets live in the bottom
  actions. The bottom bar shows the preset name, and tapping it opens a compact
  mix sheet with per-sound play/pause and volume. Readers can edit the six
  included presets, create personal presets and choose any included or
  personally imported music track for each one. The app bundles 12 music tracks
  and 6 ambience layers; personal tracks and presets stay local to that
  browser/device and are never uploaded.
- Audio: complete engine/UI. All 18 slots are committed (~55 MB total);
  `audio-working/` and `audio-raw/` keep the uncompressed originals and unused
  candidates (gitignored). They are not automatically available in the public
  app: users can batch-import their own files into the local library. Public
  additions still require a licence/redistribution review and credits.
- Translation cache: implemented (image + target language).
- Spoiler policy: implemented in shared code, enforced in Worker and mirrored in
  the client for immediate feedback; the full suite has 51 unit tests.
- Documentation: this file + `README.md` + `public/audio/README.md` +
  `docs/MUSIC_PIPELINE.md` + `docs/MUSIC_PROMPTS.md` +
  `docs/SOUND_REDESIGN.md`.
- Music strategy: implemented as a mixed public catalogue of credited Pixabay
  recordings and original Treblo tracks; no runtime music generation. Verify
  provider terms before publishing additional generated tracks. Personal Marvel
  recordings remain local-only.
- **Pending Watcher v2 (2026-12-02):** `docs/WATCHER_V2.md` diagnoses the model,
  prompt and session problems reported by the owner (label echo, no general
  knowledge, photo-mandatory flow, chat tied to a page, slow first answer). The
  label-echo bug and the image lightbox are fixed. The owner approved: reliability
  over cost, **Contexto** by default, and removing the Reading page. The model
  benchmark is in `docs/MODEL_BENCHMARK.md`: route images to Llama 4 Scout and
  text to Mistral Small 3.1. **Scout and Mistral ignore the top-level `image`
  field**, so `runVision` must use content parts for them or it will ship
  confident hallucinations. **§17 is the current handover: the owner's latest
  bug report (English answers, conversation reliability, chat height, missing
  Ask action) with root causes, files and acceptance criteria.**
- Visual reference: `docs/reference/space-reference.jfif` is a mood board only;
  it is not loaded by the app and no Marvel artwork is used.
- Git: `origin` is configured to `Axgaldo/beyond-the-panels`. Only local commits
  are created by the agent; **the developer performs pushes with GitHub Desktop**.

## 3. Non-negotiable constraints (from the brief)

- AI requests go through Cloudflare Workers; **no credentials in frontend**.
- Workers AI only: `VISION_MODEL` for image turns (default Llama 4 Scout) and
  `TEXT_MODEL` for text chat (default Mistral Small 3.1). **Image payloads are
  model-specific**: Llama 3.2 Vision takes a top-level `image`; Scout and Mistral
  need OpenAI-style content parts and otherwise answer without seeing the page.
  Do not add providers casually.
- GitHub Pages hosting via GitHub Actions. No traditional database, no Firebase,
  no paid infrastructure required — **for the current local-first stage**. The
  owner's future library/cloud stage (§20) revisits this when it is green-lit.
- Client-side preferences/sessions; IndexedDB for images, translations, audio and
  chat history.
- Do not cache API responses indiscriminately. Ask answers are never cached.
- Music must not stop or restart when navigating. The engine lives outside React
  routes.
- Spoil protection cannot be prompt-only. Keep the pre-inference gate and the
  post-inference guard intact. **Contexto** (owner decision, 2026-12-02) allows
  general background knowledge and questions without a photo, but future events,
  deaths, twists, endings and secret identities stay blocked. A question that
  points at the page ("this panel", "qué dice esta viñeta") still needs one.
- Never infer reading progress from a character/series identification.
- Sound is an ambient experience, not an SFX board. The owner approved
  AI-generated music (Treblo) on 2026-12-01, so it is allowed, but every file
  needs a recorded licence/credit and no prompt may imitate a named artist or a
  protected theme. See `docs/MUSIC_PIPELINE.md`.
- **The app is exclusively in Spanish** (owner decision, 2026-12-02 evening —
  supersedes the original brief's "English default UI"): UI copy, the Watcher's
  answers (always Spanish, whatever language the question is written in),
  manifest and store copy. Server-injected strings must be Spanish too. Cosmic
  visual identity.
- Fully installable PWA.
- Do not push. Commit locally with clear messages.

## 4. Stack

| Area | Choice | Notes |
| --- | --- | --- |
| Build | Vite 8 + React 19 + TypeScript 5.9 | `npm run build` runs full typecheck first |
| Styling | Tailwind CSS 4 via `@tailwindcss/vite` + custom CSS layer | Design tokens in `src/styles/global.css` |
| Routing | `react-router-dom` v7, **HashRouter** | Avoids GitHub Pages 404/SPA fallback issues |
| State | Zustand 5 + `persist` | Small stores, actions kept close to state |
| Storage | Dexie 4 / IndexedDB + localStorage | See §7 |
| Icons | `lucide-react` | Original icon use, no Marvel assets |
| Fonts | American Captain (self-hosted OTF) + `@fontsource-variable/inter` | Self-hosted, offline-friendly; American Captain for comic display, upright and uniform |
| PWA | `vite-plugin-pwa` 2 (Workbox) | `injectRegister: null`; manual registration in `PwaBanners` |
| Worker | Cloudflare Workers + Workers AI binding | Wrangler 4, config in `worker/wrangler.jsonc` |
| Tests | Vitest | `tests/policy.test.ts` |

Dependencies are intentionally ranges (`^latest`) in `package.json`; lockfile is
committed.

## 5. Repository map

```
.github/workflows/deploy.yml   GitHub Pages build/deploy (typecheck + tests + VITE_BASE)
index.html                     App shell, meta, PWA entry
vite.config.ts                 Base path, aliases, PWA manifest/workbox
shared/                        Pure TS used by client AND worker
  types.ts                     Domain types, language lists, limits
  policy.ts                    Spoiler gate, output guard, glossary/session sanitisation
  api.ts                       Request/response contracts, route constants
  pricing.ts                   Vision model pricing snapshot + neuron estimates
src/
  App.tsx                      Lazy routes, shell, audio init, PWA toasts
  components/                  Shell, background, modal, audio slider, sigil, badges…
  assets/fonts/
    AmericanCaptain.otf        Display font (American Captain, Regular)
  audio/
    catalog.ts                 Music tracks, ambience layers (+ colour/image), presets
    engine.ts                  Module-level singleton AudioEngine (decks + layers)
    store.ts                   Zustand view of the engine, presets, local files
    localLibrary.ts            IndexedDB blobs + object URLs + validation
    AudioLibrary.tsx           Assign/replace/remove local audio per slot
    MixerSheet.tsx             Bottom-sheet mixer (volumes, layers, master)
    MixPeek.tsx                Compact current-mix sheet from the Now Playing bar
    mixerStore.ts              Open/close state for the mixer sheet
    availability.ts            HEAD probe for missing bundled files
  watcher/
    api.ts                     Worker client, typed errors, timeout
    image.ts                   Client resize/compress/hash, IndexedDB image cache
    translationCache.ts        Narrow translation cache (image + target language)
    chatStorage.ts             Per-session chat history in IndexedDB
    components/                TranslationView, AskMessage, GateCard, context bar
    errors.ts                  API error → i18n key
  pages/                       Home, Sound, unified Watcher, Usage, Settings
  store/                       prefs, sessions, usage, toasts
  i18n/                        Flat EN/ES dictionaries + provider
  lib/db.ts                    Dexie schema
public/
  audio/README.md              Asset licensing + drop-in instructions
  images/ambience/             Original comic vector art (rain/fire/wind/forest/city/space)
  icons/                       Generated PWA icons
  favicon.svg
worker/
  wrangler.jsonc               AI binding, vars, compatibility date
  src/index.ts                 Router, CORS, rate limits, health
  src/ask.ts                   Ask gate → prompt → parse → output guard
  src/translate.ts             Translation request → JSON normalisation
  src/prompts.ts               System prompts + JSON schemas
  src/ai.ts                    Single inference call, schema fallback, usage
  src/http.ts                  Env type, CORS, errors, body limits, rate limit
  src/images.ts                Data-URL validation/size limits
tests/policy.test.ts           Policy, guard, normalisation, catalogue, i18n, pricing
scripts/generate-icons.mjs     Rebuilds PNG icons from the SVG sigil
scripts/generate-ambience-art.mjs  Rebuilds the original ambience WebP backgrounds
docs/MUSIC_PIPELINE.md         Music creation, licensing, variants and scaling plan
docs/MUSIC_PROMPTS.md          Copy-paste Suno/Udio prompts for moods and ambience
docs/WATCHER_V2.md             Chat-first redesign plan: model, memory, knowledge scope
docs/MODEL_BENCHMARK.md        Workers AI comparison with the owner's own pages
docs/FONTS.md                  Display/UI fonts, provenance and licence notes
```

## 6. Architecture notes

### 6.1 Audio engine (critical invariant)

`src/audio/engine.ts` exports a **singleton instantiated at module scope**, not
inside a React component. `App` only calls `useAudioStore.init()`; route changes
never unmount or recreate the engine.

- Music uses **two `HTMLAudioElement` decks** (A/B) for crossfade. Switching
  tracks waits for `canplay`, starts the new deck, ramps it in and ramps the old
  one out over `CROSSFADE_SECONDS` (2.8 s).
- Ambience uses one looped element per layer, created on demand, with independent
  gain targets and fade in/out.
- `HTMLAudioElement` (rather than Web Audio buffers) is deliberate: long tracks
  stream instead of being fully decoded; volume ramps run on a 40 ms interval.
- Effective volume = layer gain × master × mute. The UI mirrors gains via
  `snapshot()`. All engine mutations emit to the Zustand store.
- **Preset-first Sound page:** `SoundPage` is a two-column grid of square tiles
  (artwork + title only; 2 per row on phones, 3–4 on larger screens). The page
  has no subtitle or section heading. Tapping a tile calls `togglePreset`: it
  starts the whole scene, or stops music + all layers if that scene is playing.
  Creating and editing move to the bottom actions ("Crear preset", "Editar
  presets"), so there are no play icons or pencils on the tiles. "Editar
  presets" lists the presets in the reader's order with up/down arrows
  (`presetOrder`, persisted and cloud-synced). Preset names are capped at 26
  characters; preset art uses the 640 px `-tile.webp` derivatives.
- **Mixer sheet:** the full `MixerSheet` (master/music/all layer sliders, layer
  picker, library, stop-all) is still available from the header bar and the
  floating Now Playing bar. The bar's title opens the compact `MixPeek` instead:
  only the current music and layers, each with play/pause and volume.
- **Mix toggling:** `toggleMix` pauses/stops music and every ambience layer
  together and can resume the preset; this fixes the old "music stops but the
  ambience keeps playing" behaviour of the bar's play/pause. `pauseAmbience` /
  `resumeAmbience` keep a layer's chosen volume while it is paused.
- Autoplay rejection (`NotAllowedError`) is **not** treated as a missing asset;
  it leaves the track paused so a later user gesture can resume.
- Music sources resolve as: local per-slot replacement (`audioAssets`) →
  reusable personal audio (`localAudioTracks`) → bundled `public/audio` path.
  Missing bundled files are surfaced via HEAD probes and playback errors.
- Persistence: selected music, layer volumes, master volume, mute, preset
  overrides and personal presets are in `localStorage` (`btp.audio`); personal
  audio blobs are in IndexedDB. Playback does **not** auto-resume after reload
  (browser policy); a resume card appears. Navigating between routes keeps audio.
- `stopAll` clears the saved mix and stops every element.

### 6.2 Watcher request flow

```
UI → src/watcher/api.ts (typed fetch, 100s timeout)
   → Worker /v1/translate or /v1/ask
      → CORS + method + body size + image validation + rate limits
      → shared/policy.evaluateAskGate (Ask only; may stop with zero tokens)
      → prompts.ts builds compact context (no previous images, bounded history)
      → Workers AI env.AI.run(VISION_MODEL, {messages, image?})
      → structured extraction + normalisation (JSON or labelled blocks)
      → Ask only: shared/policy.guardWatcherAnswer (redaction/identification rules)
      → response + usage (reported if present, otherwise estimated)
```

The client never calls Cloudflare directly. The Worker has **no secret**; it
uses the `AI` binding. CORS is an origin allowlist (localhost + optionally any
`*.github.io`). API responses are `no-store`.

### 6.3 Unified Watcher workspace

`src/pages/WatcherPage.tsx` is the only Watcher surface. `/watcher`,
`/watcher/translate` and `/watcher/ask` all render it (the extra routes are kept
for old links). The layout is chat-first:

- **Conversation history**: a sidebar on desktop and a Chats modal on mobile
  (`conversations` in IndexedDB). New chats are created and titled from the first
  message, switchable and deletable; pages and digests travel with the chat.
- **One page card**, not tabs: a compact thumbnail (tap for the lightbox) with the
  target language, Translate / View translation, Look again, Add page and remove.
  There is no Translate/Ask mode switch; translation is an action on the page and
  its result opens as a scrollable card at the top of the thread.
- **Adding pages:** the + action on the page card and the composer paperclip
  open a small chooser with **Hacer foto** (camera, primary) and **Elegir de la
  galería**; the empty-state panel still shows both buttons directly.
- Each page holds its image id, compressed data URL, object URL, translation,
  usage, cache flag and error state.
- Chat messages carry `imageId`; a message without one belongs to the whole
  conversation and stays visible whichever page is attached.
- Translate first or ask first both work. If a translation exists, text questions
  reuse a compact summary; visual questions send the image once and then use the
  page digest. “Look again” clears the digest so the next visual question resends
  the image once.
- A new conversation clears pages and digest; it never deletes the translation
  cache.

### 6.4 Translation performance and Ask

**Current baseline (2026-12-02, live Worker, real page photos):** Scout reads the
page at **~2.2–3k image tokens** (Llama 3.2 needed 6.7k), translation completes in
**~6.5 s warm** plus ~1 s for the Mistral polish pass; text-only Ask ~3.5 s; Ask
with an image ~6–9 s. A cold vision model costs 15–20 s for the first page, which
is why `/v1/warmup` loads both models when the Watcher mounts. Numbers below are
from the Llama 3.2 era and kept for history.

- Client compression: long edge 1700 px, JPEG quality ladder, target ≤ ~2.15 MB;
  the prepared blob is hashed (SHA-256), stored in IndexedDB and reused for both
  modes. Measured test images were 87–137 KB and the network delta was ~0.2 s.
- **Measured bottleneck:** the same page at 1700, 1400 and 1200 px produced
  **exactly 7,038 prompt tokens** and ~12.8–15.5 s of inference. Workers AI
  normalises the image token budget, so lowering resolution does not reduce
  latency; keep 1700 px for lettering legibility.
- The compact Quick prompt (bubbles + terminology only) produced 6,672 prompt
  tokens, 281 output tokens and ~12.4 s on a six-bubble test page. Most time is
  model inference, not upload or client compression.
- **Streaming was investigated:** first token emerged after ~6 s. Because Quick
  returns one structured JSON document, streaming would only show partial JSON
  until the document is complete, adds fragile incremental parsing and does not
  make the finished translation arrive sooner. It is not enabled; keep a reliable
  structured response and optimise reuse instead.
- **Reuse policy:** text questions against an existing translation send no image;
  visual questions send it once; follow-ups send a digest. This avoids a full
  ~7k-token vision pass for the common “what does this caption mean?” case.
- Translation cache key is image hash + target language. Repeated pages (including
  across reloads) are instant and spend no tokens.
- If the model ignores the JSON instruction and replies in prose, the Worker makes
  a text-only repair call to convert it; this is cheaper than re-sending the image.
- Ask output uses labelled blocks (`ANSWER:`, `OBSERVATIONS:`, …) because Llama
  ignores JSON schemas for long answers. The parser accepts markdown/underscore
  variants and synthesises an answer from observations when `ANSWER` is missing.
  Do not reintroduce `response_format` for this model.
- Client and Worker expose timings: `meta.timings.inferenceMs/serverMs`, plus
  image preparation/bytes in the browser console (`[watcher] … timing`).

### 6.5 Reading sessions & reveal levels

`ReadingSession` (shared type) is an **internal record**; the reader never
fills a form. There is **one shared reading session across all conversations**
(`WatcherPage.send` uses `useActiveSession()`): glossary, characters, facts,
reveal level and confirmed position accumulate for the reader, not per chat —
a deliberate decision (2026-12-03, §15), documented as such since §18.3 I
flagged the original mismatch.
It holds a confirmed position
if the reader states one in chat, a reveal level, characters met, glossary and
confirmed facts. `sanitizeSession` strips a confirmation timestamp that has no
actual position, and strips unconfirmed facts. “Extended” (the **Contexto**
default) still never allows future events. The compact context sent to the model
is bounded (≤ 60 glossary entries, ≤ 30 names, ≤ 24 facts, ≤ 16 facts in prompt).

### 6.6 Spoiler safeguards (do not weaken)

`shared/policy.ts`:

1. **`evaluateAskGate`** (pre-inference):
   - empty question → clarify
   - a question that points at the page (“this panel”, “qué dice esta viñeta”)
     and no image/translation/digest → needs image; general questions pass
   - asks about future/ending/death/reveals (EN + ES patterns) → **refuse**
   - needs prior narrative context and no confirmed progress → clarify
   - page-only reveal level for narrative context → clarify
2. **`guardWatcherAnswer`** (post-inference):
   - sanitises length/control chars
   - detects future-language leaks and removes offending sentences or returns a
     safe refusal
   - removes identifications in `page-only`
   - flags `spoilerRisk`
3. **Worker prompt** reiterates the contract, but is not the only defence.
4. **Client mirror** improves UX and avoids pointless requests; it is advisory,
   the Worker is authoritative.

Known limitation: pattern matching is heuristic. Prefer adding new patterns and
tests over weakening the gate. Do not add a “disable spoiler protection” switch.

## 7. Storage, caching & privacy

| Key/table | Location | Contents | Cleared by |
| --- | --- | --- | --- |
| `btp.language` | localStorage | UI language | Settings → erase all |
| `btp.prefs` | localStorage | reduced motion, default reveal/target, Worker URL, onboarding | Settings |
| `btp.audio` | localStorage | selected track, volumes, mute, preset order (not playback) | Settings |
| `btp.sessions` | localStorage | reading sessions/context | Settings |
| `btp.usage` | localStorage | 14 days of neuron estimates | Usage reset / Settings |
| `btp.handoff` | sessionStorage | Quick → Ask page bridge | new conversation / attach new page |
| `images` | IndexedDB | compressed page photos (blob, hash id) | Settings → clear images |
| `translations` | IndexedDB | translation-only cache records + estimate | Settings → clear cached translations |
| `audioAssets` | IndexedDB | user-assigned local audio blobs | Settings → clear local audio |
| `chats` | IndexedDB | legacy per-session chat history (migrated on first load) | Settings → erase all |
| `conversations` | IndexedDB | conversation history: messages, attached page ids and page digests | Delete in the chat list / Settings |

- No images, prompts, chat or answers are stored on the server. The Worker logs
  only unhandled errors (without prompt/image content).
- Service worker precaches only the app shell (JS/CSS/HTML/fonts/icons); it
  **does not** precache audio or API responses and has no API runtime cache.
- Ask responses are never cached. Only deterministic Quick Translate output is
  cached, and the user can erase it.
- Image URLs from IndexedDB are object URLs, revoked on cache clear.

## 8. Usage monitoring

`shared/pricing.ts` holds per-model neuron rates derived from the published
$/million-token prices at $11 per million neurons: Llama 4 Scout 24,545 in /
77,273 out; Mistral Small 3.1 31,909 / 50,455; Llama 3.2 11B 4,410 / 61,493.
10,000 free neurons/day. A real page (Immortal Hulk photo) consumed ~3,000 prompt
tokens and **~93 neurons** for the full translation including the polish pass;
text Ask ~38 neurons; Ask with an image ~74. The Worker falls back to text + a
3,000-token image allowance only when reported usage is absent. The client stores
daily totals in `btp.usage` and shows a budget ring and 7-day chart. These are
**estimates**; the Cloudflare dashboard is the source of truth. Quick Translate
cache hits spend nothing and are not recorded.

## 9. Development

Requirements: Node 22+ (Vite 8), npm.

```bash
npm install
npm run dev            # http://localhost:5173
npm run typecheck      # app + node config + worker
npm test               # Vitest policy/domain tests
npm run build          # typecheck + Vite build + PWA generation
npm run preview        # preview production build
npm run icons          # regenerate PWA icons (sharp)
npm run art            # regenerate original ambience WebP backgrounds
```

Worker:

```bash
npm run worker:dev     # wrangler dev, default :8787
npm run worker:deploy
npm run worker:tail
```

To point the frontend at the Worker:

- Development: `.env.local` with `VITE_WATCHER_API_URL=http://localhost:8787`
  (or paste it in Settings; the Settings value wins).
- Production build: set the GitHub Actions **repository variable**
  `VITE_WATCHER_API_URL` to the deployed Worker URL. The workflow passes it at
  build time. Users can still override it in Settings.

### Cloudflare Worker first run

1. `npx wrangler login`
2. Accept the Meta Llama licence once for the account by sending
   `{"prompt":"agree"}` to
   `@cf/meta/llama-3.2-11b-vision-instruct` (dashboard or API).
3. `npm run worker:deploy`.
4. Optionally tighten CORS: set `ALLOWED_ORIGINS` to your exact Pages origin and
   `ALLOW_GITHUB_PAGES=false` in `worker/wrangler.jsonc` (or the dashboard).
5. Health check: `GET https://<worker>/v1/health`.

### GitHub Pages

- Workflow `.github/workflows/deploy.yml` runs typecheck + tests, builds with
  `VITE_BASE=/<repo>/`, uploads `dist`.
- Enable **Settings → Pages → Build and deployment → GitHub Actions**.
- Routing uses the hash router, so no 404 fallback is needed.
- The PWA scope/start URL are relative and work under the repository subpath.

## 10. Audio assets

The public app bundles 12 music tracks and 6 ambience loops. There are two local
paths in **Sound Dimension → Mis pistas** (also available from Settings):

1. **Reusable personal tracks:** batch-import MP3/OGG/M4A/AAC/WAV/WebM files under
   30 MB each into `localAudioTracks`. Select them in any number of presets.
2. **Slot replacement:** replace one bundled music/layer slot through the
   advanced section; records remain in the legacy `audioAssets` table.

Both local paths stay in IndexedDB on that browser/device and are never uploaded.
User presets/overrides live in `btp.audio` local storage. To publish a new file,
confirm redistribution rights, add it at the path in `src/audio/catalog.ts`, and
record its licence/source/credit in `public/audio/CREDITS.md`. `.gitignore`
ignores newly added audio files by default, so only force-add reviewed assets.

AI-generated tracks are allowed under the owner-approved Treblo decision, but
verify that the plan permits redistribution before publishing. Do not imitate
named artists or protected themes; personal Marvel tracks remain local-only.

## 11. Conventions

- TypeScript strict; no `any` unless unavoidable. Shared code must stay free of
  DOM/Cloudflare APIs so it can run in both environments.
- **UI copy is Spanish-first.** During the Spanish-only migration (§18.5),
  `src/i18n/messages/es.ts` becomes the single source of truth and
  `MessageKey`; `en.ts` is deleted together with the EN/ES parity test, which
  is replaced by a completeness/non-empty test on `es.ts` alone. All new copy
  goes straight into `es.ts`.
- Use the existing design tokens/classes (`.panel`, `.btn`, `.chip`, `.field`,
  `.eyebrow`, `.audio-range`, `.ambience-tile`, `.speech-bubble`, `.watcher-zone`,
  `.comic-kicker`, etc.) before inventing new CSS.
- **Visual system:** flat comic minimalism. American Captain only for display
  headings, upright (no italics or synthetic oblique) and **always uppercase**
  (`text-transform`, so lowercase accented glyphs are never used); Inter for UI.
  Soft 1px borders, 16–18px radii, no textures, halftones, sunbursts or hard
  offset shadows. Yellow and pink are the only loud accents; other colour comes
  from the ambience artwork.
- **Navigation:** desktop top bar (Sound / Watcher); mobile bottom bar with Home /
  Sound / Watcher. The Reading page is gone (`/reading` redirects to `/watcher`).
  Settings is a single header icon; the neuron counter lives in Settings → Usage,
  not in the header. Do not reintroduce the 248px sidebar, separate Quick/Ask tabs
  or usage chip.
- **Layout:** mobile first. Sound is preset-first with square two-per-row tiles
  and no per-card controls; detailed mixing lives in the compact bar sheet
  (`MixPeek`) or the full mixer sheet, and preset editing in the bottom actions.
  No dashboard of stats. The Watcher is one workspace: page first, then
  Translate/Ask on the same page.
- **Mobile viewport:** pages must fit a 412×915 and a 360×740 phone without
  pushing the fixed tab bar out of view. `html`/`body` clip horizontal overflow
  with `overflow-x: clip` (never widen the layout viewport with decoration
  outside an `overflow-hidden` panel). The route wrapper is a column flex:
  `.page-enter > *` is `min-width: 0`, and any grid/flex child that holds
  non-wrapping text (chat titles, chips) needs `min-w-0` too — a long Home chat
  title once widened the whole page to ~526 px on a 412 px phone. `body` keeps
  `touch-action: manipulation` so double taps do not leave the app zoomed. The
  Home cards collapse to short horizontal rows below `sm`; keep that compact
  variant when editing them.
- **Overlays and Back:** every modal/bottom sheet (shared `Modal`,
  `MixerSheet`, `MixPeek`) registers through
  `src/lib/overlayHistory.ts`; the Android/browser Back button closes the
  topmost overlay and keeps the current tab, instead of navigating the hash.
  Never implement a new overlay without `useOverlayBack(open, onClose)`.
- **Demo honesty:** a slot with no audio shows a Demo chip and opens the audio
  library instead of pretending to play. The page-level Demo banner only appears
  when every slot is empty.
- **Original art only:** ambience backgrounds are generated vector art in
  `public/images/ambience` via `npm run art`. Never add Marvel artwork, character
  art, logos or copied UI assets.
- **Personal audio:** user-imported tracks are stored in the separate
  `localAudioTracks` IndexedDB table; they may be referenced by multiple presets
  but never uploaded, synced, precached or bundled automatically. `audioAssets`
  remains the legacy per-catalogue-slot replacement table.
- **Watcher:** keep the cosmic multiverse cues (eye sigil, indigo, pink) while the
  rest of the app stays quiet; translations and chat use speech-bubble language.
- Use `notify()` for short feedback; avoid blocking alerts. Destructive actions
  use the `Modal` component.
- Preserve hash routing unless you also add GitHub Pages SPA fallback support.
- Comments explain *why*, not *what*.

## 12. Tests & manual verification done

Automated (`npm test`, 51 tests): future-spoiler gates (EN/ES), vague
“about to happen” gate, context/progress gate, page-only gate, digest acceptance,
output redaction, future-tease redaction with observation fallback, identification
removal, malformed model output, labelled-prose parsing, future follow-up
filtering, glossary consistency, session sanitisation, translation normalisation,
image signature validation, catalogue integrity, audio preset override/list
resolution and deleted-local-track fallback, i18n copy checks and pricing math.

Manual runtime checks (local browser):
- App shell, compact home, player-first Sound (before §19) and unified Watcher at
  mobile 390, tablet and desktop widths; no horizontal overflow on the main routes.
- Audio: assigned local WAV files previously to verify playback, gain ramping,
  persisted mix, resume banner and playback across route navigation. With the
  current set of local files the tracks decode and play; empty slots keep the Demo
  chip and never play.
- Unified Watcher: add page → Translate (action on the page card) → Ask; the
  translation opens as a card above the same thread. Request bodies verified:
  - text question after translation: **no image**, translation summary present;
  - visual question ("Who is this?"): image + translation summary;
  - next follow-up: no image, page digest present.
- Translation cache hit returns the saved result with no new request.
- Reading session, Settings, Usage and audio library still render and work.
- Sound redesign desktop preview: preset gallery rendered at 945×860 with two
  columns and no horizontal overflow or console errors. This was a local dev
  visual spot-check, not mobile or real-device QA.
- Sound redesign mobile viewport check (2026-12-03, agent): production preview
  at 390×844 and 320×568 — no horizontal overflow, no clipped text, mobile nav
  clear, copy fully Spanish; one minor nit: the inline "Añadir música a tus
  presets" link is ~16 px tall. Still not on-device Android/iOS QA.
- `wrangler deploy` and `/v1/health` succeed on the live Worker.

Performance measurements (2026-12-01, live model):
- Same six-bubble page at 1700, 1400 and 1200 px: all **7,038 prompt tokens**,
  287 completion tokens, 12.8–15.5 s; upload was ~0.2 s and files 87–137 KB.
  Workers AI normalises the vision token budget, so resolution is not the lever.
- Compact Quick prompt: 6,672 prompt tokens, 281 completion tokens, ~12.4 s.
- Streaming test: first token after ~6 s; the completed structured JSON still
  requires the full generation. Streaming is intentionally not enabled.
- Selective reuse eliminates a full vision call for text questions after a
  translation; this is the meaningful perceived-speed improvement.

Live end-to-end verification (2026-12-01):
- Meta licence accepted; model `@cf/meta/llama-3.2-11b-vision-instruct` responds.
- Real translation returned six ordered bubbles; real Ask returned labelled
  observations/basis; future-facing output is gated/redacted.
- GitHub Pages deployment #2 succeeded with `VITE_WATCHER_API_URL` baked in.

Not verified: real audio crossfade between two licensed tracks, iOS/Safari PWA
installation, screen-reader pass, visual regression screenshots, live Cloudflare
global rate-limit behaviour.

## 13. Outstanding / next steps

Priority order:

1. Spanish-only UI, always-Spanish answers, mojibake fix and Spanish guard
   strings are complete and live (§18.6 items 1–2). The `docs/WATCHER_V2.md`
   decisions (model routing, Contexto default, Reading removal) are settled.
2. Verify the new preset-first Sound experience on real Android and iOS devices:
   touch layout, first-gesture playback, safe areas and rapid preset changes.
   The visual pass and local preset editor are implemented; device QA remains.
3. Push the pending local commits (unified Watcher, UI simplification, README/app
   links, bundled audio) with GitHub Desktop so Pages serves the latest frontend;
   the Worker is already live with the compact translation prompt and reuse logic.
4. Model routing is live (Scout for images, Mistral for text). Keep the payload
   adapter intact: Scout/Mistral need content parts. If quality disappoints on
   real pages, revisit the benchmark before adding a provider.
5. Audit the unbundled downloaded candidates in `audio-working/` and `audio-raw/`
   for quality, loop suitability and redistribution rights before adding any to
   the public catalogue. Keep personal/Marvel recordings local.
6. If perceived speed is still a problem, prototype streaming with a tolerant
   incremental JSON parser behind a flag; do not replace the reliable structured
   path without measuring completion quality.
7. ~~Consider `README` screenshots~~ — done (2026-12-03): three mobile
   screenshots in `docs/screenshots/`, referenced from the README.
8. Persist the page/digest across reloads (P3 in `docs/WATCHER_V2.md`), then
   conversation history with automatic titles.
9. Consider Cloudflare’s rate-limiting binding or a Durable Object/KV counter for
   globally accurate limits if usage grows; current limiter is per isolate.

## 14. Known limitations (honest list)

- **Model quality:** Scout reads pages well for a 17B model but OCR on curved,
  glossy photos still fails sometimes (merged bubbles, invented words); Mistral
  writes the most natural Spanish. Ask uses labelled blocks, translation has a
  text-only JSON repair pass and a Mistral polish pass. Human-quality OCR is not
  guaranteed.
- Vision cost estimate uses a fixed image-token fallback; the live model reports
  actual usage, which the Worker prefers. Usage remains a local estimate in the
  dashboard.
- Worker rate limits are in-memory per isolate; not a global quota.
- The Worker has no database by design, so it cannot deduplicate images or store
  server-side translations. Reuse is client-side (IndexedDB).
- Scout inference takes ~6–9 s per page warm and 15–20 s cold; the translation
  polish adds ~1 s. Streaming is not enabled because a structured translation only
  becomes useful when the JSON is complete.
- The first Ask after a translation sends the image once **only when the question
  needs visual evidence**; text questions reuse the translation. Visual follow-ups
  use a page digest. This heuristic is not perfect; a text question that actually
  needs a visual detail may get a translation-only answer.
- Pages and their digests are persisted per conversation (image blob in the
  `images` table, page ids + digest in `conversations`), so a reload restores the
  page, its translation and the context; the image is not re-sent just to rebuild
  context. The visual heuristic is not perfect; if the digest lacks a detail the
  model asks to see the page again.
- Only one active page is analysed at a time; up to 8 pages can be queued and
  translated sequentially for glossary consistency.
- Sound: all 18 slots are bundled; a slot drops to Demo only if its file is
  missing or fails to load.
- Spoil leak detection is regex-based. The QUESTION gate is deliberately
  conservative and may occasionally refuse a benign question; the ANSWER
  redaction is deliberately narrow (explicit future narration only, since
  2026-12-03) and no longer mutilates benign background answers. A redacted
  answer falls back to visible observations when possible.
- All 18 audio slots are bundled; a slot only falls back to Demo if its file is
  missing or fails to load.
- Ambience backgrounds are original vector/WebP illustrations, not photographic
  art; they are intentionally abstract and character-free.
- Personal tracks and saved presets are local to one browser profile/device;
  there is no account or cloud sync. Clearing local audio removes the files and
  repairs preset references to deleted local tracks.
- PWA offline covers the shell, not AI requests or uncached audio.
- ~~Some copy pluralisation is literal~~ — resolved 2026-12-03 (message counts
  use `common.messageOne`/`messagesCount`; chat timestamps force the Spanish
  24-hour locale; the unused `stats.pages` key was removed).

## 15. Decisions log (why)

- **HashRouter** over BrowserRouter: zero-config GitHub Pages, including PWA
  start URL under a subpath.
- **Two audio elements** over Web Audio graphs: streaming long tracks without
  decoding; crossfade still smooth; simple recovery from autoplay blocks.
- **Zustand singleton engine outside React**: guarantees playback survives route
  unmounts; avoids re-creating audio on re-render.
- **Reveal levels do not unlock future events**: safety beats user toggle.
- **Translation cache key ignores glossary**: a page’s own merged terminology
  must not invalidate its cached reuse; explicit cache clear is the escape hatch.
- **Local audio assignment first**: the brief's audio library is not available
  yet; the app must still be fully usable and testable, so files can be attached
  from the device without committing them.
- **Initial comic redesign**: the first cosmic-glow dashboard was replaced by an
  original comic language (Bangers, flat colour, large panels). The multiverse
  theme is concentrated in The Watcher.
- **Clean comic pass**: the halftone/sunburst/hard-shadow layer was later removed
  per user feedback. Soft borders, flat surfaces and reduced copy are now the
  default; the display face is reserved for headings.
- **Display font switch (2026-12-06)**: Bangers was replaced by American Captain
  (the owner supplied `AmericanCaptain-MdEY.otf`) because its slanted, irregular
  lettering was hard to read. American Captain is upright, uniform and close to
  classic comic-logo lettering; it is self-hosted in `src/assets/fonts` and the
  UI stays in Inter. See `docs/FONTS.md`.
- **Unified Watcher**: separate Quick/Ask products were merged into one workspace
  sharing image, translation, chat and conversation. A later pass removed the
  mode tabs and moved translation into the page card, so the chat is always the
  main surface. This satisfies the “one assistant” requirement.
- **Selective image reuse**: after a translation, text questions do not resend the
  page; visual questions send it once and then use a digest. This is the main
  latency win available without changing the model.
- **Compact Quick prompt**: translation-only output (bubbles + terminology) reduces
  prompt/output overhead without losing reading order in tested pages.
- **AI music allowed (2026-12-01)**: the owner replaced the original "no
  AI-generated music" rule after testing Treblo. The library mixes licensed
  Pixabay recordings with original AI tracks, all credited in
  `public/audio/CREDITS.md`. Licensing and "no style imitation" still apply.
- **Audio compressed, not trimmed**: full-length tracks are kept because the user
  prefers to preserve material; 160/128 kbps MP3 with loudness normalisation takes
  the library from 215 MB of downloads to ~48 MB bundled.
- **Top nav + mobile bottom bar**: the old 248px sidebar consumed space and felt
  like a dashboard. Desktop uses a slim top bar; mobile uses four short tabs.
- **Mixer as a bottom sheet**: detailed volume controls stay out of the preset
  gallery but remain available from the persistent player and Sound page.
- **Original vector ambience art**: AI image generation was unavailable and stock
  Marvel-style art would be a rights problem, so the six scenes are generated by
  `scripts/generate-ambience-art.mjs` and committed as WebP.
- **Images compressed client-side**: cost control and reliability while keeping
  1700 px lettering legible; the Worker rejects >2.5 MB inline images.
- **No server storage**: meets “no traditional database”, keeps privacy strong.
- **English default UI, target translation default Spanish**: matches the
  product brief (English UI default) and the primary reader’s use case.
  *Superseded 2026-12-02 (evening) by the Spanish-only decision below.*
- **Spanish-only app (2026-12-02, evening)**: the owner retired the bilingual
  English-default design. UI, the Watcher’s answers (always Spanish, never
  inferred from the question), the PWA manifest and store copy are Spanish-only.
  Why: the English default plus an advisory prompt rule let the chatbot drift
  into English mid-answer (verified live — §18.1), and the EN/ES toggle plus two
  dictionaries added complexity without value for a single-language reader.
  The translation target stays a separate concept (default Spanish). See
  §18.5 for the bounded implementation plan.
- **One shared reading session (2026-12-03)**: the glossary, characters,
  facts, reveal level and confirmed position remain a single global context
  shared by all conversations — now a deliberate design, not an accident
  (§6.5). Why: the reader is one person, an accumulated glossary keeps
  terminology consistent across chats and pages, and per-conversation sessions
  would reintroduce the session bureaucracy the owner rejected. If glossary
  contamination ever shows up across different series, revisit by scoping the
  session to the conversation.

## 16. Commit workflow

Commits are local. Suggested grouping for future work:

- UI/design: `feat(ui): ...`
- audio engine/catalog: `feat(audio): ...`
- Watcher client/Worker/policy: `feat(watcher): ...` / `fix(policy): ...`
- docs/status: `docs: ...`

Always run `npm run typecheck`, `npm test` and `npm run build` before committing
changes that touch runtime code. Do not push.

**Every commit bumps the app version** (owner rule, 2026-12-03). Raise `version`
in `package.json` — minor for user-visible features, patch for fixes — and keep
`package-lock.json` (the two root entries) and the README version badge in sync.
`__APP_VERSION__` reads `package.json`, so this is the version the reader sees in
Settings. Do not commit a change without the bump.

## 17. Handover — open bugs and pending work (2026-12-02)

This section is for the next agent. It records what the owner reported, what was
already tried, where the code is, and what "fixed" means. Read §1–16 first.

**State at handover:** commit `4bbda22` (local, not pushed), Worker
`b488ae76` deployed, 35 tests, typecheck and build green. The frontend on Pages
is older until the owner pushes.

### 17.1 Bugs reported by the owner (fix in this order)

#### A. The Watcher answers in English and the answers are often wrong

- **Symptom:** questions written in Spanish get English answers; content is
  sometimes evasive or incorrect. This happens with both the text model
  (Mistral) and image turns (Scout).
- **Cause (likely):** `WATCHER_SYSTEM` rule 9 only says "Answer in the language of
  the reader's question". Mistral defaults to English when the system prompt is
  English and the question is short. Nothing in the request states the language.
- **Fix:** detect the question language in the Worker and pass it explicitly.
  - `worker/src/ask.ts` (after `sanitizeUserText`): a small `detectLanguage()`
    (Spanish if `¿ ¡ ñ` or common Spanish stopwords; English otherwise). Put it in
    `shared/policy.ts` so it can be unit-tested.
  - `worker/src/prompts.ts` `buildWatcherUserPrompt`: add
    `"The reader wrote in Spanish. Answer in Spanish."` (or English/German/…).
  - Keep translation language independent: `targetLanguage` is for translation
    only; never reuse it as the chat language.
  - Add tests: Spanish question → prompt contains the Spanish instruction; English
    question → English instruction.
- **Acceptance:** 10/10 Spanish questions answered in Spanish in the production
  build, including short ones ("¿quién es este?", "¿qué pasa aquí?").

#### B. Conversations are still unreliable

- **Symptom:** the chat seems to reset or switch by itself; sometimes the page
  disappears after translating or asking; the list does not feel trustworthy.
- **What is already done:** conversations live in IndexedDB (`conversations`
  table); messages save on every append; pages and digests are stored per
  conversation; page-only conversations are listed; `updatedAt` bumps on page
  attach; duplicate pages are deduped; a bootstrap guard avoids overwriting fast
  user actions.
- **Remaining suspects (check in this order):**
  1. **Fire-and-forget writes.** `appendMessage` calls `saveConversation(...)`
     without awaiting, and `persistPages` calls `updateConversation(...)` without
     awaiting. Switching conversation immediately after sending/attaching can
     lose the last write. Fix with an awaited write queue per conversation, or
     `await` the save in `openConversation`/`startConversation` before switching.
  2. **Two sources of truth for the active id.** `conversationId` state and
     `currentConversationId()` can disagree during the first render ('' vs a new
     id). `currentConversationId()` writes to a record with empty messages; if the
     user then switches, that record is orphaned. Log the id used for every save.
  3. **Bootstrap race.** `bootstrappedRef`/`userTouchedRef` were added, but the
     effect runs twice under StrictMode. Verify with a console log that
     `applyConversation` runs at most once per mount.
  4. **HMR noise.** In this environment the dev server reloads every few seconds
     (`[vite] hot updated … WatcherPage.tsx`), which wipes in-memory state and
     makes the bug look worse. **Always test with the production build**
     (`npm run build` with `VITE_BASE`, then `npm run preview`), not `npm run dev`.
- **Instrumentation to add (temporary, behind `import.meta.env.DEV`):** log
  `conversationId`, `messages.length`, `pages.length` on boot, switch, save and
  apply. Reproduce, then remove.
- **Files:** `src/pages/WatcherPage.tsx` (`appendMessage`, `addFiles`,
  `removePage`, `openConversation`, `startConversation`, `applyConversation`,
  `ensureConversation` effect), `src/watcher/conversations.ts`, `src/lib/db.ts`.
- **Acceptance:** send a message, attach a page, switch conversation and come
  back within 1 s each time; nothing is lost; reload restores exactly the same
  chat, page and translation; deleting a chat switches cleanly.

#### C. The chat is too small / the layout is not optimised

- **Cause:** to keep the composer above the fixed nav on mobile, the thread was
  capped at `max-h-[29vh]`. It fits but feels tiny, and the page card + header
  eat most of the screen.
- **Fix direction:** make the Watcher a full-height flex column instead of a
  scrolling page with capped boxes:
  - container `flex h-[calc(100dvh-var(--shell-header)-var(--safe-bottom))] flex-col`
    (or a grid with `minmax(0,1fr)` for the thread and `auto` for composer);
  - thread `min-h-0 flex-1 overflow-y-auto`, composer at the end (no `max-h`);
  - collapse the page card to a 56–64 px bar (thumbnail + title + primary action)
    that expands on tap; collapse the “Context is on…” line into a chip;
  - desktop: keep the sidebar and let the thread use the remaining height.
- **Acceptance:** at 390×844 the thread is at least ~45 % of the viewport, the
  composer is always visible, and nothing overlaps the bottom nav at 320×568.

#### D. After a photo there is only “Translate”; asking should be primary

- **Symptom:** the page card's only prominent (yellow) action is Translate; the
  owner expects “ask about this page” to be the main action, with translation as
  a secondary tool.
- **Fix:** in the page card, make **Ask about this page** the primary button
  (focus the composer, do not send anything) and **Translate** secondary; when a
  translation exists, show “View translation” as a third, quiet action. The chat
  must stay the visual centre of the screen.
- **Acceptance:** a first-time reader attaches a page and immediately sees how to
  ask a question; translation is discoverable but not the main call to action.

#### E. The spoiler guard withholds benign answers

- **Symptom:** general questions ("Who is Spider-Man?") sometimes return “Part of
  that answer was withheld…” and `SPOILER_RISK` warnings.
- **Cause:** `guardWatcherAnswer` applies `FUTURE_ANSWER_PATTERNS` to every answer;
  an origin story or a “death of…” phrase trips it, even without a page.
- **Fix:** when the request has no image and no digest, either skip the
  sentence-level redaction (keep the pre-gate refusal for future questions) or
  narrow the patterns to explicit future markers. Add tests for “Uncle Ben died”
  in a background answer.
- **Files:** `shared/policy.ts`, `worker/src/ask.ts`.

### 17.2 Older issues still open

- **Model reliability:** Scout still misreads curved/glossy photos and sometimes
  merges bubbles; Mistral gives the best Spanish but misses visual nuance. See
  `docs/MODEL_BENCHMARK.md`. Re-benchmark before changing models.
- **Digest transcript** (2026-12-03, resolved as a prompt nudge): `WATCHER_SYSTEM`
  rule 10 now asks the model to quote the readable dialogue and captions in
  OBSERVATIONS the first time it reads a page, so later text questions can be
  answered from the digest without seeing the page again (Worker `600b0220`).
- **Conversation management** (2026-12-03, resolved): rename (pencil per chat),
  title search (sidebar + Chats modal), and `deleteConversationWithCleanup`
  removes a deleted chat's page images and cached translations when no other
  conversation references them (verified live: shared blobs kept, orphans
  removed).
- **Home** (2026-12-03, resolved): the dead "reading session" card is now
  "Chats recientes" — the three most recent conversations with a deep link
  (`#/watcher?chat=<id>`) that opens exactly that chat.
- **Offline banner** (2026-12-03, resolved): rendered in-flow as the first
  child of `main` instead of fixed at `top-16`; it pushes content down (and
  the Watcher's flex column shrinks) instead of covering the title.
- **Sound page redesign:** resolved by the 2026-12-03 preset-first pass (§19);
  real Android/iOS device QA is still pending.
- **Watcher watermark** (2026-12-03, resolved): the eye sigil sits behind the
  thread at low opacity (0.08).
- **No real-device pass** on iOS Safari (PWA install, keyboard, safe areas).
- **Worker rate limits** are per isolate; the neuron usage is an estimate.

### 17.3 Non-obvious traps (do not relearn these)

- **Image payloads are model-specific.** Llama 3.2 Vision takes a top-level
  `image`; Scout and Mistral require OpenAI-style content parts and **silently
  answer without the image** otherwise. `worker/src/ai.ts` builds both; do not
  simplify it away.
- **Warm-up matters.** `/v1/warmup` loads both models when the Watcher mounts; a
  cold Scout costs 15–20 s.
- **Translation runs Scout + a text-only Mistral polish**; the polish must keep
  `sound` items unchanged and names from the glossary.
- **Digests are keyed by image id**, pages store `imageId` + blob separately.
- **Page-only conversations must stay listed** and count for `updatedAt`, or a
  page attached before the first message disappears on reload.
- **Do not tie the answer language to the translation language.**
- **`t()` keys must exist in both `en.ts` and `es.ts`** (test enforces parity).
- **Test UI with the production preview**, not the dev server, in this
  environment.

### 17.4 Test protocol

```bash
npm run typecheck
npm test
$env:VITE_BASE='/beyond-the-panels/'; npm run build
$env:VITE_BASE='/beyond-the-panels/'; npm run preview
# http://localhost:4173/beyond-the-panels/
```

Manual checklist:

1. New chat → Spanish question → answer in Spanish.
2. Attach a page → Ask is the obvious primary action → ask a question → answer
   uses the page; send a second question → no image in the request (check the
   Network tab: `pageDigest` present, `image` absent).
3. Translate → card appears above the same thread; reload → page + translation
   restored and the chat is the same.
4. Create three chats, switch quickly after sending → no message or page is lost;
   delete the active one → the next one loads.
5. 390×844 and 320×568: composer visible, thread readable, no horizontal scroll,
   no overlap with the nav.

### 17.5 Suggested order (superseded by §18.6)

Kept for history; §18.6 is the current order.

1. Language detection + explicit reply language (A).
2. Ask-primary page card and full-height layout (C, D).
3. Conversation write queue + instrumentation, then remove the caps that were
   only there to hide the layout problem (B).
4. Digest transcript + guard tuning (E and §17.2).
5. Polish: rename chats, image cleanup, offline banner, watermark, sound page.

## 18. Live audit (2026-12-02, evening) — verified state and direction

A second handover, written the same evening §17 was. The whole Watcher path
(client, Worker, shared policy) was read line by line on commit `5fb6e94`, and
the **production build** (`VITE_BASE=/beyond-the-panels/`, `npm run preview`)
was driven in the owner's Chrome against the **live Worker**, including a real
Spanish question ("¿Quién es Spider-Man?", no page) with the UI switched to ES.
Bugs A and E reproduced live; several new bugs were found. This section is
authoritative over §17.5.

### 18.1 Reproduced live

- The answer body came back in Spanish (Mistral follows the question), but
  every system string was English: "Part of that answer was withheld to avoid
  spoiling the story.", "Careful — this touches on events beyond the page.",
  "BASIS: OBSERVED" and the server-injected "Some details were withheld
  because they could reveal events beyond the page you shared." (18.3 F/G/H).
- A general no-photo question had benign content withheld by the spoiler guard:
  bug E confirmed end to end.
- Also confirmed working: auto-title from the first message, new conversations
  without messages staying out of the list, page + translation restore after
  reload, instant translation-cache reuse.

### 18.2 §17.1 bugs confirmed in code (locations)

- **A:** no language field anywhere in the Ask path (`shared/api.ts:37-47`);
  rule 9 (`worker/src/prompts.ts:33`) is the only and advisory language
  instruction; the whole prompt scaffolding and output labels are English.
- **B:** confirmed and worse than documented — see 18.3 J.
- **C:** thread capped at `max-h-[29vh]` / `sm:max-h-[52vh]`
  (`WatcherPage.tsx:928`); the enclosing section has auto height so `flex-1`
  is inert; the composer scrolls with the document.
- **D:** there is **no "Ask about this page" action at all**; the only yellow
  primary button in the page card is Translate (`WatcherPage.tsx:755-821`).
- **E:** `guardWatcherAnswer` applies `FUTURE_ANSWER_PATTERNS` to every answer
  with no knowledge of image/digest presence (`shared/policy.ts:191-273`, leak
  check at 227-228); bare patterns (`spoiler`, `the ending`, `death of`,
  Spanish bare verbs `gana/muere/pierde`) redact benign background answers.

### 18.3 New bugs found and verified (not in §17)

- **F. Mojibake in the vision heuristic — the top Spanish-quality bug.**
  `WatcherPage.tsx:102` contains double-encoded UTF-8: `qui[eÃ©]n`,
  `expresi[oÃ³]n`, `s[iÃ­]mbolo`, `vi[nÃ±]eta`, `acci[oÃ³]n`, `qu[eÃ©]`.
  Those character classes never match real accented words, so "¿quién es
  este?", "¿qué expresa su cara?", "¿qué es este símbolo?" are classified as
  text-only once a translation exists → the image is not sent, the model
  answers from the translation summary alone and the Worker strips
  observations/identifications — evasive or wrong answers exactly where the
  reader points at the page. This is a main contributor to "el chatbot no
  entiende / responde mal". Fix: repair the encoding, make the keyword list
  Spanish-first (English words as fallback), and add tests with accented
  questions.
- **G. Server-injected guard strings are hardcoded English.**
  `shared/policy.ts:237, 249-251, 283-294`: the withheld-note, the
  "On this page:" fallback and `safeRefusal()` are written into `answer`
  verbatim and never localized (verified live with the ES UI on). With a
  Spanish-only app the simplest fix is to write these strings in Spanish in
  `shared/policy.ts` and update the tests that assert the English prose.
- **H. "BASIS: OBSERVED" on photo-less general questions.** Verified live: a
  no-image, no-digest question still renders `BASIS: OBSERVED`. Hide the basis
  chip when no page is attached, or render a knowledge/background basis.
- **I. The reading session is global, not per conversation.** `send()` uses
  `useActiveSession()` (`WatcherPage.tsx:123, 463-464`), so glossary,
  characters, facts and reveal level bleed across every chat (§6.5 notes the
  deviation). Scope it to the conversation, or make the sharing explicit and
  documented.
- **J. Conversation writes race and corrupt.** All five write sites are
  fire-and-forget (`void`, `WatcherPage.tsx:186, 349-352, 365, 449, 551`);
  `saveConversation`/`updateConversation`
  (`src/watcher/conversations.ts:76-110`) are read-then-put whole-record
  writes with no transaction, so concurrent writes silently drop fields (a
  digest or a page list). Switching conversation while an Ask is in flight
  appends the answer to the **new** thread in memory but saves it under the
  **old** id (`appendMessage`'s updater, lines 444-454). Four id-creation
  sites (171-176, 260, 447, 592) can mint orphan records, and
  `updateConversation` creates ghost "Sin título" chats that survive because
  the list keeps page-only records. `lastSentImageRef` is not persisted, so
  the first visual question after every reload re-sends the image. Fix
  direction: one awaited write queue per conversation, a single id source of
  truth, and request-level conversation locking that survives switches.
- **K. Small verified defects to sweep in the Spanish pass.**
  `settings.modelNote` still says Llama 3.2; `home.watcherStat` mentions
  "Llama 3.2 Vision · spoiler-gated"; `README.md` still says audio is "not
  bundled yet" (all 18 files are committed); the manifest is English
  (`lang: 'en'`, English name/shortcuts; the "Quick Translate" shortcut points
  at the legacy `#/watcher/translate`); the offline banner (`top-16`) covers
  the page H1 on mobile; Home still links a "reading session" card to the
  retired `/reading`; `removePage` rewrites `createdAt` (attach order lost);
  `ReadingContextBar` is dead code; the Sound page's music catalogue sits at
  the very bottom and the hero play button just scrolls there.

### 18.4 What the audit did NOT find broken

The audio engine and catalogue, client image compression + hash reuse, the
translation cache, the Worker payload adapter (content parts for Scout and
Mistral), zero-token pre-gate refusals, IndexedDB image handling and the PWA
shell all match their documentation. The mechanics are sound; the problems are
language, heuristics, write discipline and layout priority.

### 18.5 Spanish-only conversion — what it takes (one bounded pass)

1. Default: `readInitialLanguage()` falls back to `'es'`
   (`src/i18n/index.tsx:24`); reduce `UI_LANGUAGES` to `['es']`
   (`shared/types.ts:19-20`). Stale `btp.language === 'en'` values are then
   ignored automatically.
2. Remove the EN/ES toggle (`src/components/AppShell.tsx:136`,
   `src/components/LanguageToggle.tsx`) and the language grid in Settings
   (`src/pages/SettingsPage.tsx:191-217`).
3. Make `es.ts` the source of `MessageKey` and of `t()`; delete `en.ts` and
   replace the EN/ES parity test (`tests/policy.test.ts:415-425`) with a
   completeness/non-empty test on `es.ts` alone.
4. Spanish manifest and shell: `vite.config.ts` (name, description, shortcut
   names, `lang: 'es'`) and `index.html` (`lang="es"`, title, meta
   description). The i18n provider already syncs
   `document.documentElement.lang`.
5. Watcher answers: add an explicit rule to `WATCHER_SYSTEM` ("You always
   write the ANSWER prose in Spanish, whatever language the reader uses") and
   end `buildWatcherUserPrompt` with "Responde siempre en español." — no
   detection, no dependence on the question's language (owner decision). Keep
   the labelled blocks (`ANSWER:`, `OBSERVATIONS:`, …) as-is: they are a
   parsing protocol, not user-facing prose. `targetLanguage` keeps governing
   only translation. Tests: a Spanish question and an English question both
   produce the Spanish instruction.
6. Localize the server-injected strings (18.3 G) and the basis chip (18.3 H).
7. Sweep the copy in 18.3 K. Keep the "cosmic narrator" voice — short, warm,
   Spanish.

### 18.6 Priority order (supersedes §17.5)

**Status (2026-12-02, night): items 1 and 2 were done, deployed and verified
live. The Sound redesign has since been implemented in §19; real-device QA
remains.** Item 1 — Spanish-only UI with `es.ts` as the single dictionary (en.ts
and the EN/ES toggles deleted), "Responde siempre en español" in the Worker
prompts, the mojibake regex fixed and extracted to `src/watcher/vision.ts`,
Spanish guard prose, `basis: 'background'` rendered as "Conocimiento
general", Spanish manifest/index.html, stale model copy fixed; Worker version
`670c6cb3`. Live evidence: a general question answered fully in Spanish with
"BASE: CONOCIMIENTO GENERAL"; "¿Quién es este?" with an existing translation
sent the image (~74 neurons, visual identifications). Item 2 — chat-first
layout: route-aware full-height `main` (`AppShell` "tall" branch), the page
card collapsed to a compact bar with **"Preguntar por esta página" as the only
yellow action** (focuses the composer; Translate is secondary), thread
`min-h-0 flex-1` with no caps. Measured: thread 57 % of the viewport at
390×844 and 33 % at 320×568, composer flush above the nav at both sizes; a
vision-model QA pass (GPT-6 Luna over real screenshots) confirmed the chat is
the visual centre at 390 and flagged the small-screen clips, which were then
fixed (header chips collapse under 430 px, icon-only Chats button, no-wrap
page title row, slimmer thumbnail). Item 3 — conversation write discipline:
every IndexedDB write goes through a per-conversation queue
(`src/watcher/writeQueue.ts`, unit-tested), `appendMessageToConversation`
reads the record inside the queue, the active conversation id lives in a
synchronous ref (one source of truth: no more double-minted ghost chats), an
answer that arrives after a chat switch is **parked in the conversation where
the question was asked** (with a toast) instead of leaking into the visible
thread, `sentImages` is persisted so a reload no longer re-sends the page
image, and opening a chat drains its pending writes first. Verified live:
mid-flight switch, reopen, reload and delete all keep every message, page and
translation. The reading session stays deliberately shared (see §15). Item 4 —
answer-guard tuning: `FUTURE_ANSWER_PATTERNS` no longer inherits the whole
question-side list; answer redaction matches only explicit future narration
("en un número posterior ella muere", "she dies in the final issue", "will
eventually", "más adelante en la historia"), while past deaths, endings as
reputation and the bare word "spoiler" stay allowed in background answers.
The pre-inference gate is untouched: future-seeking questions are still
refused before any inference. Verified live: "¿Quién es Spider-Man?" returns
its full answer with no withheld note, and the Uncle Ben test (EN + ES)
guards the benign case. Note the deliberate consequence: a general question
may reveal famously-known background such as Spider-Man's public identity —
Contexto trades silence for usefulness; tighten the patterns if the owner
dislikes it. Item 5 (polish) is also done (2026-12-03, night): "Chats
recientes" on Home with a `?chat=` deep link, chat rename + title search,
image/translation cleanup on chat delete, in-flow offline banner, Watcher
watermark, Spanish 24-hour chat timestamps, digest-transcript prompt nudge,
bespoke preset covers generated by `npm run art:presets` (six original vector
scenes plus their 640 px square `-tile.webp` derivatives), and README screenshots (`docs/screenshots/`) reviewed by a
vision-model QA pass. What remains before the §20 stage: real-device QA
(Android/iOS) and pushing the local commits.

1. **Spanish-only pass** (18.5) + always-Spanish answers in the Worker + the
   mojibake fix with tests (18.3 F) + Spanish guard strings (18.3 G). This
   bundle is what makes the chatbot feel right to its only reader.
2. **Ask-primary + full-height layout** (§17.1-C/D): collapse the page card to
   a bar (thumbnail + title + one primary action); "Preguntar sobre esta
   página" is the only yellow action and just focuses the composer; Translate
   is secondary; the thread becomes `min-h-0 flex-1` inside a `dvh` column
   with the composer pinned above the mobile nav.
3. **Conversation write queue** (18.3 J) and a per-conversation session scope
   decision (18.3 I); then remove the caps that only hid the layout problem.
4. **Guard tuning** (§17.1-E): no sentence redaction without an attached page
   or digest (keep the pre-inference gate), split answer patterns from
   question patterns, and add the "Uncle Ben died" test.
5. **Polish (historical list; Sound work superseded by §19):** replace Home's
   dead reading card with recent chats, offline banner position, Watcher watermark,
   chat rename and image cleanup on chat delete.

### 18.7 Traps to add to §17.3

- `questionNeedsVision` was saved with mojibake once; never edit that regex
  without adding accented-Spanish tests.
- Dev (StrictMode) doubles the bootstrap migration and `appendMessage`'s side
  effects: ghost chats and duplicated messages under `npm run dev` are
  dev-only artifacts; judge reliability only on the production preview.
- `updateConversation` creates records from nothing: any call with a fresh id
  writes a ghost "Sin título" conversation that the list will show.
- The PWA service worker precaches the app shell on `localhost:4173`; a new
  production build can still be served from the old precache (autoUpdate only
  refreshes on the next visit). After rebuilding, hard-reload or unregister
  the SW (`navigator.serviceWorker.getRegistrations()`) before judging the
  preview, or you will test the previous build by mistake.
- Tailwind arbitrary `calc()` values need underscores around the operators:
  `h-[calc(100dvh_-_var(--shell-header))]` works,
  `h-[calc(100dvh-var(--shell-header))]` is invalid CSS and is silently
  ignored — the page then renders unconstrained.
- The route-transition wrapper `div.page-enter` (App.tsx) sits between
  `main` and the page root. Any full-height page needs that wrapper to be
  `flex h-full min-h-0 flex-col`, or the flex height chain breaks at the
  first hop.

## 19. Sound redesign handover (2026-12-03)

The Sound page's preset-first redesign is implemented. Full change log, storage
model, licence boundaries, verification commands and outstanding device QA are
in [`docs/SOUND_REDESIGN.md`](docs/SOUND_REDESIGN.md).

- Main screen: compact now-playing strip + responsive one-tap scene preset
  gallery. Detailed volume sliders are in `MixerSheet`, not repeated on every
  tile.
- Presets: six built-ins are editable/restorable; readers can also create and
  delete personal presets. Music, layer composition and layer volumes persist in
  `btp.audio`; Zustand migration v1→v2 preserves old mix preferences.
- Tracks: bundled catalogue stays at 12 music + 6 ambience files. Multiple
  personal tracks can be batch-imported, stored once in Dexie v3's
  `localAudioTracks`, and reused across presets. Existing `audioAssets` slot
  replacement records remain intact. Neither personal track files nor presets
  are uploaded or shared between devices.
- Safety: no extra downloaded audio was bundled. `audio-working/` and
  `audio-raw/` remain ignored candidate/source folders. Review licensing,
  redistribution rights and loop quality before promoting a track into the
  public catalogue.
- Verified in this pass: typecheck, 51 unit tests and production build pass.
  Real Android/iOS first-gesture, safe-area, touch and 320×568 visual checks
  remain pending.
- DeepSeek V4.1 Flash provided a static architecture review. Its concerns about
  reusable track identity, migration, deletion fallback and rapid preset taps
  informed this implementation; its iOS autoplay and device QA cautions remain.

## 20. Future stage — comic library, cloud sync and comic-linked chats (owner's vision, refined 2026-12-03)

The owner's next qualitative leap, recorded so future agents can plan for it.
**Nothing here is started**; it supersedes parts of §3 only when the owner
green-lights the work. Refined on 2026-12-03 night: the audio stays bundled
(streaming is already on demand — the audio-to-cloud idea is cancelled), and
the library is a **catalog with comic-linked Watcher chats**; the heavier
"upload and read full comics in-app" idea is deferred until the catalog proves
itself.

### 20.1 The refined vision, in the owner's words

- **Library = catalog (confirmed 2026-12-03; no in-app reader for now).**
  Entries are metadata plus a cover photo the reader uploads from their own
  copy (gallery or camera): título, año, artistas (with roles:
  guionista/dibujante), editorial, serie o colección, personajes principales,
  categoría (edición format — número suelto / tomo / omnibus / manga —
  confirmed), **ISBN opcional** and **notas propias**; the Watcher also gets a
  derived "serie original" context from each entry. Filters by artista,
  categoría, colección y personajes; classic **grid and list views**; tapping
  an entry opens a detail sheet (big cover + data + Edit) and the edit form is
  the same component as "add new".
- **Comic-linked conversations.** A new chat can optionally attach a comic
  (name + artists + year travel with it), and every library entry has a
  **"Preguntar al Vigilante"** action that starts exactly that chat. The
  Watcher then knows which series/creative team it is being asked about — no
  guessing from a photo — while the anti-spoiler rules stay: the reading
  position must still be stated or confirmed before any plot context.
- **AI autofill for new entries.** Type the title and main artists and the
  Watcher suggests the rest — never the photo, which is always the reader's
  own. Spanish editions are the hard case the owner flagged (2026-12-03):
  many comics are Panini España or omnibus volumes that marvel.fandom.com —
  US/English-centric — does not cover, and Panini/Amazon have no public API.
  The answer is a layered lookup, always presented as editable suggestions
  with the source cited and Spanish-language output:
  1. Model knowledge (free; covers famous runs and their originals regardless
     of edition — and the original series is what the Watcher's answers
     actually need).
  2. **ISBN → Google Books API** (`books.googleapis.com/v1/volumes`): free,
     structured JSON, no key at low volume, and Spanish editions, tomos and
     omnibus ARE listed — every Panini comic carries an ISBN. An optional
     ISBN field in the form anchors this.
  3. General web search via a free-tier search API (Tavily or Brave) plus a
     one-shot fetch of the best result — Panini's product page, Tebeosfera,
     marvel.fandom's public MediaWiki API for US originals — and LLM
     extraction of the HTML. Amazon is deliberately avoided (anti-bot).
  4. Manual entry stays the honest fallback: autofill is an accelerator, not
     a guarantee. Lookups are cached client-side (title + artists →
     suggestions) so nothing searches twice.
- **Cloud persistence** (Firebase, the owner's reference): Firestore for
  library entries, conversations (messages as a subcollection), presets and
  glossary; Storage for cover images only — small and private per account.
  **No-account mode**: today's app intact, library hidden.

### 20.2 Decisions still open before code

1. ~~**Catalog-only confirmed?**~~ Resolved 2026-12-03: catalog-only, the
   in-app reader stays out of scope for this stage. Covers are kilobytes, not
   gigabytes.
2. ~~**Categoría vocabulary**~~ Resolved 2026-12-03: edición format (número
   suelto, tomo, omnibus, manga). "Notas propias" and an optional ISBN join
   the form; the provider is **all-Firebase in principle**.
3. **Firestore model**: `users/{uid}/library/{comicId}` entries,
   conversations with messages as a subcollection (Firestore's 1 MB doc limit),
   presets and glossary per user; Storage rules keep covers private to the
   account.
4. **The §3 constraint flip.** "No traditional database, no Firebase" becomes
   "Firebase for signed-in users, none for anonymous". The README's "no
   database" promise and §7's privacy table get a matching rewrite when the
   stage starts.
5. **Copyright stays non-negotiable.** The library is personal storage
   visible only to the owner's account: never share, never redistribute, and
   the AI autofill never downloads artwork — the cover photo is always the
   reader's own.
6. **Migration is an import, not a rewrite.** Anonymous-mode data already has
   clean serialisable shapes after §18/§19 (conversations, presets,
   `localAudioTracks`); an account import copies them into Firestore and
   IndexedDB stays the offline cache.
7. **Blaze plan + budget alerts**: the no-cost Storage tier is gone for new
   projects; verify current Firebase pricing when the stage starts. With
   covers-only storage the monthly cost is negligible.
8. **Auth.** No-account mode = today's app. Account mode = email/Google
   sign-in with the library opt-in. No social features are planned.
9. **Comic-linked context vs the shared session**: with comic-linked chats,
   per-conversation comic context (and per-comic reading position) starts to
   make sense — revisit §15's shared-session decision when the library lands.
   The spoiler gate keeps the confirmed-position rule either way: knowing
   WHICH comic never unlocks plot beyond where the reader stands.
   Provider-wise, Firebase (the owner's reference) vs Cloudflare R2/D1
   remains a choice; with covers-only the cost is negligible either way —
   choose by simplicity. The Worker stays the AI gate, gains the autofill
   endpoint, and stores nothing.

### 20.3 Suggested order

(1) Firebase project + rules + optional sign-in shell (app unchanged), (2)
library CRUD: add/edit form, grid/list views, detail sheet, filters, covers in
Storage, (3) comic-linked conversations + "Preguntar al Vigilante", (4) AI
autofill — model knowledge first, then the marvel.fandom.com MediaWiki
enrichment, (5) sync conversations/presets behind the account, (6) revisit
the in-app reader only if still wanted.

### 20.4 Implementation phases (agreed 2026-12-03)

- **Phase A — local-first (DONE 2026-12-03, live-verified).** The library lives
  in IndexedDB (Dexie v4: `comics` + `comicCovers`) with the exact shapes
  Firestore uses. Built by DeepSeek V4.1 Flash subagents against owner-written
  contracts (types, CRUD, i18n keys, api contracts) in parallel:
  `LibraryPage` (grid/list views, four filters, detail sheet with
  "Preguntar al Vigilante"), `ComicForm` (shared add/edit with the priority
  flow: scan ISBN > type ISBN > search by title/artists/year > manual),
  `IsbnScanner` (native BarcodeDetector + lazy @zxing/browser fallback),
  `autofill.ts` + Worker `/v1/comic-suggest` (model knowledge, Spanish-edition
  aware: "Civil War Must Have" -> Panini/2007/Civil War/original series, in
  ~2 s), and comic-linked conversations (`?comic=` deep link, header chip,
  `comicContext` passed as reader-confirmed metadata — the spoiler gate keeps
  the confirmed-position rule). Verified live end to end, including a fix
  discovered during verification: "este cómic" no longer trips the deictic
  needs-image gate (work-level reference ≠ physical page; pattern split in
  `PAGE_REFERENCE_PATTERNS`, test added). 52 tests green; Worker `47b87af9`.
- **Phase B — Firebase account (implemented 2026-12-03, pending the owner's
  console steps).** Lazy Firebase client (`src/firebase/client.ts`, dynamic
  imports — the anonymous app never pays the SDK), `useAuthStore` (Google +
  email/password), `src/library/cloud.ts` (Firestore mirror + Storage covers,
  two-way newest-wins sync), Settings "Cuenta" panel with "Sincronizar
  biblioteca", writes/deletes mirrored when signed in. The web config is
  public (security = rules); `.env.local` for dev, the
  **FIREBASE_VITE_ENV repository secret** feeds Pages builds (workflow step
  included). Owner console checklist: paste the Firestore + Storage rules and
  add `axgaldo.github.io` to Authentication authorized domains — both in
  `docs/FIREBASE_SETUP.md`. **Add-new flow priority (confirmed by the
  owner):** scan ISBN (barcode, EAN-13) > type ISBN > search by title with
  optional artists/year > manual entry.
- **Conversations + presets sync (2026-12-03, DeepSeek subagents).**
  Ajustes → Cuenta → "Sincronizar todo" now merges library, conversations and
  preset mixes sequentially with one result line. Conversations: Firestore
  meta doc + `messages` subcollection, page photos in Storage
  (`users/{uid}/pages/{imageId}`), per-write cloud mirrors inside the local
  write queue, and a **tombstone doc** (`users/{uid}/tombstones/conversations`)
  so a stale device cannot resurrect a chat deleted elsewhere. Presets: one
  last-write-wins doc (`users/{uid}/audio/presets`) stamped by a new
  `presetsUpdatedAt` in `btp.audio`; personal audio FILE blobs and playback
  state stay device-local by design. The Firestore/Storage rules in
  `docs/FIREBASE_SETUP.md` cover every path (Firestore rules do NOT cascade
  into subcollections — each block is explicit). Known v1 caveats: the open
  Watcher page does not refresh its chat list after a sync (navigation does);
  a first-ever push reports one redundant pull (monotonic stamp warm-up).


