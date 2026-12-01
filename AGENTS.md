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
   Cloudflare Workers AI with **Llama 3.2 11B Vision**, reachable only through a
   Cloudflare Worker.
3. **No spoilers** — the Watcher never assumes the comic, issue, volume, page or
   reading progress, and never reveals events beyond what the reader has
   confirmed. This is enforced by backend gates, not only by a prompt.

The visual language is an original cosmic-multiverse aesthetic (deep space,
violet/cyan/magenta gradients, an eye-like sigil). It is not a dashboard and not
a generic chatbot. No Marvel artwork, logos or copyrighted UI assets are used.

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
- Latest local changes (Worker parser/guard/usage fixes plus the ink-and-halftone
  visual redesign) are **committed locally but not pushed**; the developer pushes
  with GitHub Desktop. Pages currently serves the previous commit until that push;
  the Worker itself is already live with the latest backend.
- Visual direction: original **ink + halftone comic** system (Bangers + Inter,
  flat colour, thick borders, hard offset shadows), large colour-coded ambience
  tiles with original vector art, desktop top navigation and a compact mobile
  bottom bar. The Watcher lives in a distinct cosmic "zone" with speech-bubble
  translation cards. No Marvel artwork, characters or logos are used.
- Audio: complete engine/UI; **no bundled music or ambience files yet**. Local
  files can be assigned per slot and are stored in IndexedDB.
- Translation cache: implemented (image + target language).
- Spoiler policy: implemented in shared code, enforced in Worker and mirrored in
  the client for immediate feedback; 31 unit tests pass.
- Documentation: this file + `README.md` + `public/audio/README.md`.
- Visual reference: `docs/reference/space-reference.jfif` is a mood board only;
  it is not loaded by the app and no Marvel artwork is used.
- Git: `origin` is configured to `Axgaldo/beyond-the-panels`. Only local commits
  are created by the agent; **the developer performs pushes with GitHub Desktop**.

## 3. Non-negotiable constraints (from the brief)

- AI requests go through Cloudflare Workers; **no credentials in frontend**.
- Only `@cf/meta/llama-3.2-11b-vision-instruct` by default. Model id is
  configurable via `VISION_MODEL`; do not add providers casually.
- GitHub Pages hosting via GitHub Actions. No traditional database, no Firebase,
  no paid infrastructure required.
- Client-side preferences/sessions; IndexedDB for images, translations, audio and
  chat history.
- Do not cache API responses indiscriminately. Ask answers are never cached.
- Music must not stop or restart when navigating. The engine lives outside React
  routes.
- Spoil protection cannot be prompt-only. Keep the pre-inference gate and the
  post-inference guard intact.
- Never infer reading progress from a character/series identification.
- Sound is an ambient experience, not an SFX board. No AI-generated music.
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
    handoff.ts                 Quick Translate → Ask bridge (sessionStorage)
    components/                TranslationView, AskMessage, GateCard, context bar
    errors.ts                  API error → i18n key
  pages/                       Home, Sound, Watcher home, Quick, Ask, Reading, Usage, Settings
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

### 6.3 Quick Translate

- Accepts up to 8 images; compresses client-side (long edge 1700 px, JPEG quality
  ladder) targeting ≤ ~2.15 MB, then hashes (SHA-256) and stores in IndexedDB.
- Processes pages sequentially using the active reading session so the glossary
  and character names grow page by page. The server merges/uses the glossary in
  the prompt.
- Translation prompt is **translation-only**: no narrative analysis, no lore.
- Live measurements: the vision model reports usage itself; a 900×1300 test page
  consumed ~6,900 prompt tokens and ~40 neurons. `IMAGE_TOKEN_ESTIMATE` is 6,000
  only as a fallback when usage is absent.
- If the model ignores the JSON instruction and replies in prose, the Worker makes
  a **text-only repair call** to convert that transcription to the required JSON.
  This costs far less than re-sending the image and avoids a failed page.
- Cache key: image hash + target language. A cached page spends no tokens. The
  glossary is stored on the record for reference but is not part of the key, so a
  page can still be reused after its own terms were merged into the session.
- Result view preserves ordering, bubble kind, original/translation, confidence,
  notes and terminology. Users can delete wrong glossary/character entries.
- “Ask The Watcher about this page” stores a handoff (sessionStorage) with the
  image id + full translation and navigates to Ask. The image and translation
  are already on-device; the user is not asked to upload again.

### 6.4 Ask The Watcher

- Auto-creates an empty reading session if none exists.
- Request policy: the first question with a page sends the compressed image once
  plus the translation summary (when coming from Quick Translate). Later
  questions send **no image**: they send a compact `pageDigest` built from the
  previous answer’s observations/identifications, plus the same translation
  summary where useful. Chat history is capped at the last 4 text turns. This is
  the main token-control mechanism.
- The client mirrors `evaluateAskGate` for instant localized gate cards (no
  network/no tokens). The server evaluates it again before inference.
- Future-spoiler questions are refused **even if** the session is “extended”. The
  reveal level only controls context/identification, never future events.
- Answers render:
  - the prose answer;
  - a basis chip (observed / identified / unconfirmed);
  - collapsible literal observations;
  - identifications with confidence;
  - spoiler-risk warning;
  - follow-up/suggested questions;
  - per-answer estimated neurons.
- **Watcher visual zone:** Watcher routes are wrapped in `.watcher-zone` (deep
  indigo, cosmic eye, halftone stars). Translation lines are rendered as original
  comic speech bubbles (yellow caption boxes, red sound effects, dashed thought
  bubbles); the greeting is a small comic cover, not a dashboard.
- **Ask output format:** this model ignores JSON schemas for longer answers, so the
  prompt requests labelled blocks (`ANSWER:`, `OBSERVATIONS:`, `IDENTIFICATIONS:`,
  `BASIS:`, `SPOILER_RISK:`, `FOLLOW_UP:`, `SUGGESTED_QUESTIONS:`). The parser
  accepts markdown and underscore variants and synthesises an answer from
  observations when the model omits `ANSWER`. Do not reintroduce
  `response_format` for this model; it degraded output during live testing.
- Chat history is persisted per session in IndexedDB (`chats`). “New
  conversation” clears the chat but not the reading session.

### 6.5 Reading sessions & reveal levels

`ReadingSession` (shared type) contains a user-confirmed position, reveal level,
characters met, glossary and confirmed facts. Progress is only set by an explicit
save in `ReadingPage`; `sanitizeSession` strips a confirmation timestamp that has
no actual position, and strips unconfirmed facts. “Extended” still never allows
future events. The compact context sent to the model is bounded (≤ 60 glossary
entries, ≤ 30 names, ≤ 24 facts, ≤ 16 facts in prompt).

### 6.6 Spoiler safeguards (do not weaken)

`shared/policy.ts`:

1. **`evaluateAskGate`** (pre-inference):
   - empty question → clarify
   - no image/translation/digest → needs image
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
| `chats` | IndexedDB | per-session conversation messages | New conversation / erase all |

- No images, prompts, chat or answers are stored on the server. The Worker logs
  only unhandled errors (without prompt/image content).
- Service worker precaches only the app shell (JS/CSS/HTML/fonts/icons); it
  **does not** precache audio or API responses and has no API runtime cache.
- Ask responses are never cached. Only deterministic Quick Translate output is
  cached, and the user can erase it.
- Image URLs from IndexedDB are object URLs, revoked on cache clear.

## 8. Usage monitoring

`shared/pricing.ts` contains a snapshot of the Workers AI vision pricing:
4,410 neurons / M input tokens and 61,493 / M output tokens; 10,000 free
neurons/day. The live model reports its own usage; a typical 900×1300 test page
consumed ~6,900 prompt tokens and ~40 neurons for translation, ~50 neurons for an
Ask answer. The Worker falls back to text + a 6,000-token image allowance only
when reported usage is absent. The client stores daily totals in `btp.usage` and
shows a budget ring and 7-day chart. These are **estimates**; the Cloudflare
dashboard is the source of truth. Quick Translate cache hits spend nothing and
are not recorded.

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
- **Visual system:** ink-and-halftone comic. Bangers for display, Inter for body.
  Flat fills, 2px borders, hard 4–7px offset shadows, halftone texture, no
  glassmorphism, no soft glows, no large gradient washes. Use comic red/yellow/
  blue accents and the per-ambience colours.
- **Navigation:** desktop top bar (Sound / Watcher / Reading); mobile bottom bar
  with short labels (Home / Sound / Translate / Ask / Reading); settings and usage
  live as compact header icons. Do not reintroduce the 248px sidebar.
- **Layout:** mobile first. Large ambience tiles; controls in the mixer bottom
  sheet or modals; avoid permanent dashboards of small controls.
- **Original art only:** ambience backgrounds are generated vector art in
  `public/images/ambience` via `npm run art`. Never add Marvel artwork, character
  art, logos or copied UI assets.
- **Watcher:** keep the cosmic multiverse zone distinct from the ink-comic rest of
  the app; translations and chat use speech-bubble language.
- Use `notify()` for short feedback; avoid blocking alerts. Destructive actions
  use the `Modal` component.
- Preserve hash routing unless you also add GitHub Pages SPA fallback support.
- Comments explain *why*, not *what*.

## 12. Tests & manual verification done

Automated (`npm test`, 31 tests): future-spoiler gates (EN/ES), vague
“about to happen” gate, context/progress gate, page-only gate, digest acceptance,
output redaction, future-tease redaction with observation fallback, identification
removal, malformed model output, labelled-prose parsing, future follow-up
filtering, glossary consistency, session sanitisation, translation normalisation,
image signature validation, catalogue integrity, EN/ES key parity, pricing math.

Manual runtime checks (local browser):
- App shell/route rendering, no console errors.
- Fixed the `useSyncExternalStore` infinite loop from an unstable usage selector.
- Audio: assigned local WAV files to music + ambience; verified playback, gain
  ramping, simultaneous layers, persisted mix after reload, resume banner, and
  **continued playback across route navigation**; verified missing-file states.
- Quick Translate: image compression/queue/error states/cache hit/no-backend flow;
  mocked Worker response verified translation rendering, glossary merge, usage
  recording, and cached reuse with zero new requests.
- Quick → Ask handoff: banner, image reused, translation summary attached; first
  Ask request includes image once; follow-up request contains **no image** and a
  page digest.
- Ask: needs-image gate, future-spoiler refusal, no-backend error, mock answer
  rendering with observations/identifications/basis.
- Reading: create/edit session, explicit position confirmation, reveal level
  change, fact confirmation, persistence in localStorage.
- Settings: backend URL save, connection success/failure, storage stats, audio
  library.
- Usage page rendering/estimate copy.
- Visual pass: desktop 1280, tablet 820 and mobile 390 screenshots; checked no
  horizontal overflow on all eight routes at 390 and no overflow at tablet; fixed
  the Settings install row, the Ask context strip and the Quick Translate result
  order on mobile; verified the mixer bottom sheet and the speech-bubble
  translation view.
- Quick Translate / Ask mobile UX: composer remains visible without scrolling;
  bottom nav uses short labels and never covers the composer on the initial view.
- `wrangler deploy` and `/v1/health` succeed on the live Worker.

Live end-to-end verification (2026-12-01):
- Meta licence accepted; model `@cf/meta/llama-3.2-11b-vision-instruct` responds.
- Real translation of a generated 900×1300 comic page returned two ordered
  bubbles, ~40 neurons, reported usage; no bad speaker/character entries after
  normalisation.
- Real Ask returned structured observations and a basis; a text-only follow-up
  with a page digest returned no image and ~17 neurons.
- Future-facing questions and answers are gated/redacted; a speculative
  “about to unfold” answer was removed and replaced with observed details.
- GitHub Pages deployment #2 succeeded with `VITE_WATCHER_API_URL` baked in;
  Settings shows “Connected”; a two-page Quick Translate run completed on the
  published site (76 neurons) and the Quick → Ask handoff answered in production.

Not verified: real audio crossfade between two full-length licensed tracks,
iOS/Safari PWA installation, screen-reader pass, visual regression screenshots,
live Cloudflare global rate-limit behaviour.

## 13. Outstanding / next steps

Priority order:

1. Push the pending local commit (Worker parser/guard/usage fixes) with GitHub
   Desktop so Pages serves the latest frontend; the Worker is already live.
2. Evaluate model quality. Llama 3.2 11B is economical but occasionally
   hallucinates expressions/characters and makes grammar errors. If quality is
   insufficient, A/B test `@cf/meta/llama-4-scout-17b-16e-instruct` or
   `@cf/mistralai/mistral-small-3.1-24b-instruct` by changing `VISION_MODEL` and
   redeploying; re-check JSON behaviour and neuron cost. Keep the spoiler gates.
3. Add the licensed audio library and credits; audit loops/gain consistency and
   verify a real music crossfade with two full-length tracks. Listen on headphones
   and phone speakers, then tune preset gains.
4. Add explicit copyright/licence metadata for audio and a simple in-app credits
   section (optional).
5. Consider `README` screenshots once the final visual pass is done.
6. Consider an export/import for reading sessions (JSON) — not requested yet.
7. Consider Cloudflare’s rate-limiting binding or a Durable Object/KV counter for
   globally accurate limits if usage grows; current limiter is per isolate.

## 14. Known limitations (honest list)

- **Model quality:** Llama 3.2 11B is cheap and fast enough, but it ignores JSON
  schemas, sometimes invents expressions not visible in the page, merges bubbles
  and produces occasional grammar errors. Ask therefore uses labelled blocks, and
  translation has a text-only JSON repair pass. The UI labels uncertain
  identifications, but human-quality OCR is not guaranteed.
- Vision cost estimate uses a fixed image-token fallback; the live model reports
  actual usage, which the Worker prefers. Usage remains a local estimate in the
  dashboard.
- Worker rate limits are in-memory per isolate; not a global quota.
- The Worker has no database by design, so it cannot deduplicate images or store
  server-side translations. Reuse is client-side (IndexedDB).
- The first Ask request after Quick Translate sends the image once more (needed
  for visual reasoning). The user never re-uploads and the page is not
  re-translated. Follow-ups send no image.
- Only one image per Ask turn (Quick Translate supports queues).
- Spoiler leak detection is regex-based and deliberately conservative; it may
  occasionally redact a benign sentence. A redacted answer falls back to visible
  observations when possible.
- No audio bundled; 18 “missing” slots until files are assigned/added.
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
- **Ink-and-halftone redesign**: the first cosmic-glow dashboard was replaced by
  an original comic language (Bangers, flat colour, hard shadows, halftone, large
  panels). The multiverse theme is now concentrated in The Watcher.
- **Top nav + mobile bottom bar**: the old 248px sidebar consumed space and felt
  like a dashboard. Desktop uses a slim top bar; mobile uses five short tabs.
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
