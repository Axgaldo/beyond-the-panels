# AGENTS.md — Beyond the Panels

> Read this before touching the code. It is the working memory of the project:
> architecture, decisions, status, limitations and the constraints that must not
> be broken. Last updated: 2026-12-01.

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
soft 1px panel outlines, restrained halftone-free surfaces, Bangers display type
and yellow/pink accents. The Watcher carries the cosmic dimension (eye sigil,
indigo surface, speech-bubble cards); the rest of the app stays quiet. It is not
a dashboard and not a generic chatbot. No Marvel artwork, logos or copyrighted
UI assets are used.

## 2. Status at a glance

- Version: `0.1.0`.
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
- Visual direction: flat comic minimalism. Soft 1px panel borders, 16–18px radii,
  no textures, no sunbursts, no stacked decorations. Bangers is used only for
  display headings; Inter handles all UI. Yellow and pink are the only loud
  accents.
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
- Sound Dimension is player-first: a single now-playing/mixer card, six large
  ambience panels with original vector art, compact presets and a separate mixer
  sheet. Audio is bundled and complete: 12 music tracks and 6 ambience layers
  (Pixabay + Treblo), compressed to 160/128 kbps and credited in
  `public/audio/CREDITS.md`; a slot still shows Demo if its file is missing or
  fails to load.
- Audio: complete engine/UI. All 18 slots are committed (~55 MB total);
  `audio-working/` keeps the uncompressed originals and the unused candidates
  (gitignored).
- Translation cache: implemented (image + target language).
- Spoiler policy: implemented in shared code, enforced in Worker and mirrored in
  the client for immediate feedback; 35 unit tests pass.
- Documentation: this file + `README.md` + `public/audio/README.md` +
  `docs/MUSIC_PIPELINE.md` + `docs/MUSIC_PROMPTS.md`.
- Music strategy: documented but **not decided/implemented**. No AI music has been
  generated. OpenCode Go exposes chat/image models only; audio requires a
  specialised service, a composer or a licensed library. Personal Marvel tracks
  remain local-only.
- **Pending Watcher v2 (2026-12-02):** `docs/WATCHER_V2.md` diagnoses the model,
  prompt and session problems reported by the owner (label echo, no general
  knowledge, photo-mandatory flow, chat tied to a page, slow first answer). The
  label-echo bug and the image lightbox are fixed. The owner approved: reliability
  over cost, **Contexto** by default, and removing the Reading page. The model
  benchmark is in `docs/MODEL_BENCHMARK.md`: route images to Llama 4 Scout and
  text to Mistral Small 3.1. **Scout and Mistral ignore the top-level `image`
  field**, so `runVision` must use content parts for them or it will ship
  confident hallucinations.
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
  no paid infrastructure required.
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
- Default UI language English; Spanish selectable. Cosmic visual identity.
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
| Fonts | `@fontsource/bangers` + `@fontsource-variable/inter` | Self-hosted, offline-friendly; Bangers for comic display |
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
  audio/
    catalog.ts                 Music tracks, ambience layers (+ colour/image), presets
    engine.ts                  Module-level singleton AudioEngine (decks + layers)
    store.ts                   Zustand view of the engine, presets, local files
    localLibrary.ts            IndexedDB blobs + object URLs + validation
    AudioLibrary.tsx           Assign/replace/remove local audio per slot
    MixerSheet.tsx             Bottom-sheet mixer (volumes, layers, master)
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
- **Mixer sheet:** the single quick-control surface (`MixerSheet`) is opened from
  the Sound hero or the floating Now Playing bar. It contains master/music volume,
  all six ambience layers, library access and stop-all. There is no sidebar.
- **Ambience tiles:** the Sound page renders six large, colour-coded image panels.
  Each layer has a dedicated original WebP background (`public/images/ambience`),
  an accent colour, a large on/off control and its own volume slider.
- Autoplay rejection (`NotAllowedError`) is **not** treated as a missing asset;
  it leaves the track paused so a later user gesture can resume.
- Sources resolve as: local IndexedDB file (blob URL) → bundled `public/audio`
  path. Missing files are surfaced via HEAD probes and playback errors.
- Persistence: selected music, layer volumes, master volume and mute are in
  `localStorage` (`btp.audio`). Playback does **not** auto-resume after reload
  (browser policy); a resume card appears. Navigating between routes keeps
  playback.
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
  its result opens as a card above the thread.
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

`ReadingSession` (shared type) is now an **internal record**: the app creates one
per conversation and the reader never fills a form. It holds a confirmed position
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
| `btp.audio` | localStorage | selected track, volumes, mute (not playback) | Settings |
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

No audio is committed. There are two supported paths:

1. **In-app local library** (current default): Sound Dimension → Set up audio, or
   Settings → Manage audio files. Each of 12 music + 6 ambience slots accepts an
   MP3/OGG/M4A/AAC/WAV/WebM under 30 MB, stored in IndexedDB and never uploaded.
2. **Bundled files**: put licensed files at the paths listed in
   `public/audio/README.md` and `src/audio/catalog.ts`. The `.gitignore` excludes
   audio extensions under `public/audio` by default (remove/force-add when the
   final licensed set is ready). Record licences/credits in that README.

Do not generate music with AI. Do not remove the licensing requirement.

## 11. Conventions

- TypeScript strict; no `any` unless unavoidable. Shared code must stay free of
  DOM/Cloudflare APIs so it can run in both environments.
- UI copy lives in `src/i18n/messages/en.ts`; **every key must exist in `es.ts`**
  (test enforces parity). Add copy to both at once.
- Use the existing design tokens/classes (`.panel`, `.btn`, `.chip`, `.field`,
  `.eyebrow`, `.audio-range`, `.ambience-tile`, `.speech-bubble`, `.watcher-zone`,
  `.comic-kicker`, etc.) before inventing new CSS.
- **Visual system:** flat comic minimalism. Bangers only for display headings,
  Inter for UI. Soft 1px borders, 16–18px radii, no textures, halftones, sunbursts
  or hard offset shadows. Yellow and pink are the only loud accents; other colour
  comes from the ambience artwork.
- **Navigation:** desktop top bar (Sound / Watcher); mobile bottom bar with Home /
  Sound / Watcher. The Reading page is gone (`/reading` redirects to `/watcher`).
  Settings is a single header icon; the neuron counter lives in Settings → Usage,
  not in the header. Do not reintroduce the 248px sidebar, separate Quick/Ask tabs
  or usage chip.
- **Layout:** mobile first. One player-first Sound layout; controls in the mixer
  bottom sheet or modals; no dashboard of stats. The Watcher is one workspace:
  page first, then Translate/Ask on the same page.
- **Demo honesty:** a slot with no audio shows a Demo chip and opens the audio
  library instead of pretending to play. The page-level Demo banner only appears
  when every slot is empty.
- **Original art only:** ambience backgrounds are generated vector art in
  `public/images/ambience` via `npm run art`. Never add Marvel artwork, character
  art, logos or copied UI assets.
- **Watcher:** keep the cosmic multiverse cues (eye sigil, indigo, pink) while the
  rest of the app stays quiet; translations and chat use speech-bubble language.
- Use `notify()` for short feedback; avoid blocking alerts. Destructive actions
  use the `Modal` component.
- Preserve hash routing unless you also add GitHub Pages SPA fallback support.
- Comments explain *why*, not *what*.

## 12. Tests & manual verification done

Automated (`npm test`, 35 tests): future-spoiler gates (EN/ES), vague
“about to happen” gate, context/progress gate, page-only gate, digest acceptance,
output redaction, future-tease redaction with observation fallback, identification
removal, malformed model output, labelled-prose parsing, future follow-up
filtering, glossary consistency, session sanitisation, translation normalisation,
image signature validation, catalogue integrity, EN/ES key parity, pricing math.

Manual runtime checks (local browser):
- App shell, compact home, player-first Sound and unified Watcher at mobile 390,
  tablet and desktop widths; no horizontal overflow on the main routes.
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

1. Decide the three Watcher questions in `docs/WATCHER_V2.md` (model A/B, Contexto
   mode, future of the Reading page), then run P1–P4.
2. Sound page: the mechanics are accepted but the layout must become more direct
   and player-first, with the music controls not buried at the bottom. Deferred by
   the owner to the next iteration (2026-12-02).
3. Push the pending local commits (unified Watcher, UI simplification, README/app
   links, bundled audio) with GitHub Desktop so Pages serves the latest frontend;
   the Worker is already live with the compact translation prompt and reuse logic.
4. Model routing is live (Scout for images, Mistral for text). Keep the payload
   adapter intact: Scout/Mistral need content parts. If quality disappoints on
   real pages, revisit the benchmark before adding a provider.
5. Tune preset gains now that real tracks exist, and check the mix under dialogue
   (a voice-over page) before calling the soundscape done.
6. If perceived speed is still a problem, prototype streaming with a tolerant
   incremental JSON parser behind a flag; do not replace the reliable structured
   path without measuring completion quality.
7. Consider `README` screenshots once the final visual pass is done.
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
- Spoiler leak detection is regex-based and deliberately conservative; it may
  occasionally redact a benign sentence. A redacted answer falls back to visible
  observations when possible.
- All 18 audio slots are bundled; a slot only falls back to Demo if its file is
  missing or fails to load.
- Ambience backgrounds are original vector/WebP illustrations, not photographic
  art; they are intentionally abstract and character-free.
- PWA offline covers the shell, not AI requests or uncached audio.
- Some copy pluralisation is literal (“1 pages observed”) — cosmetic.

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
  default; Bangers is reserved for display headings.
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
- **Mixer as a bottom sheet**: keeps the Sound page focused on big ambience panels
  and makes volume controls available from the persistent player.
- **Original vector ambience art**: AI image generation was unavailable and stock
  Marvel-style art would be a rights problem, so the six scenes are generated by
  `scripts/generate-ambience-art.mjs` and committed as WebP.
- **Images compressed client-side**: cost control and reliability while keeping
  1700 px lettering legible; the Worker rejects >2.5 MB inline images.
- **No server storage**: meets “no traditional database”, keeps privacy strong.
- **English default UI, target translation default Spanish**: matches the
  product brief (English UI default) and the primary reader’s use case.

## 16. Commit workflow

Commits are local. Suggested grouping for future work:

- UI/design: `feat(ui): ...`
- audio engine/catalog: `feat(audio): ...`
- Watcher client/Worker/policy: `feat(watcher): ...` / `fix(policy): ...`
- docs/status: `docs: ...`

Always run `npm run typecheck`, `npm test` and `npm run build` before committing
changes that touch runtime code. Do not push.

