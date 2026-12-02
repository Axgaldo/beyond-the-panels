# Beyond the Panels

[![Version](https://img.shields.io/badge/version-v0.1.0-ffcd4a?style=flat-square)](https://github.com/Axgaldo/beyond-the-panels)
[![Live](https://img.shields.io/badge/live-GitHub%20Pages-ff5c9d?style=flat-square)](https://axgaldo.github.io/beyond-the-panels/)
[![Pages build](https://img.shields.io/github/actions/workflow/status/Axgaldo/beyond-the-panels/deploy.yml?branch=main&label=pages%20build&style=flat-square)](https://github.com/Axgaldo/beyond-the-panels/actions/workflows/deploy.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-f7f0e2?style=flat-square)](LICENSE)
[![PWA](https://img.shields.io/badge/PWA-installable-6ee7a0?style=flat-square)](https://axgaldo.github.io/beyond-the-panels/)

**Live app:** [axgaldo.github.io/beyond-the-panels](https://axgaldo.github.io/beyond-the-panels/)  
**Source:** [github.com/Axgaldo/beyond-the-panels](https://github.com/Axgaldo/beyond-the-panels)  
**Made by:** [Axgaldo](https://github.com/Axgaldo)

An installable, cosmic reading companion for Marvel comics: a continuous
ambient soundscape for the page in your hands, and **The Watcher** — a
multimodal assistant that translates pages and answers questions without
spoilers.

> Original project. Not affiliated with Marvel. Character and series names belong
> to their respective owners. No Marvel artwork, logos or interface assets are
> included.

## Two experiences

### Sound Dimension

- Six music moods (tension, drama, comedy, epic, mystery, adventure) and six
  ambience layers (rain, fire, wind, forest, city, outer space).
- Mix several layers at once with independent volumes and smooth fades.
- Music crossfades between tracks instead of stopping.
- Curated presets: Council of Worlds, Storm at the Edge, Campfire Interlude,
  Ascent, The Quiet Investigation, Far Frontier.
- **Playback survives navigation** because the audio engine lives outside React
  routes.
- Audio is bundled: 12 music tracks and 6 ambience layers, licensed and
  credited in [`public/audio/CREDITS.md`](public/audio/CREDITS.md). You can
  still assign your own files in the app (stored in IndexedDB, never
  uploaded) — see [`public/audio/README.md`](public/audio/README.md).
- Music strategy, AI-generation licensing questions and the planned
  variants/stems pipeline are documented in
  [`docs/MUSIC_PIPELINE.md`](docs/MUSIC_PIPELINE.md).

### The Watcher

One assistant, one workspace: photograph a page, then either **Translate** it or
**Ask** about it. Both modes share the same photograph, translation, conversation
and reading context. You can translate first and ask later, or ask first and
translate afterwards, without re-uploading the page.

- **Translate**: fast, economical page translation with ordered speech bubbles,
  consistent names and a local cache.
- **Ask**: questions about identities, dialogue, expressions, symbols, references
  and relationships visible in the page. Answers separate what is **observed** from
  what is merely **identified**.
- Spoiler protection and confirmed reading progress remain enforced by the Worker
  and the client gate.

### Design

A restrained comic identity: deep ink background, soft card outlines, Bangers
display type and yellow/pink accents. Sound Dimension uses a player-first layout,
six large colour-coded ambience panels with original vector art and a bottom-sheet
mixer. The Watcher keeps the cosmic eye and speech-bubble language. No Marvel
artwork, characters or logos are used. Slots with a missing or broken file
clearly show a Demo chip instead of pretending to play.

### The spoiler promise

The Watcher never assumes which comic, edition, issue, volume or page you are
reading. It:

- never reveals future events, endings, deaths, twists or secret identities;
- never uses general Marvel knowledge to go beyond the page you shared;
- asks you to confirm your position before using narrative context;
- blocks future-seeking questions **before inference** and redacts leaks after
  inference;
- lets you choose how much confirmed context it may use (page only, confirmed
  context, extended — still spoiler-free).

## Stack

- React 19 + TypeScript + Vite 8, Tailwind CSS 4
- Zustand, Dexie (IndexedDB), React Router (hash routing for GitHub Pages)
- `vite-plugin-pwa` (Workbox) for an installable app shell
- Cloudflare Workers + Workers AI: Llama 4 Scout (vision) and Mistral Small 3.1 (text)
- No database, no Firebase, no paid infrastructure required

## Local development

Requires Node 22+.

```bash
npm install
npm run dev
```

Open <http://localhost:5173>. The Sound Dimension works immediately. To use The
Watcher locally, deploy/run the Worker and point the app at it.

### Run the Worker locally

```bash
npx wrangler login
npm run worker:dev
```

Create `.env.local`:

```bash
VITE_WATCHER_API_URL=http://localhost:8787
```

Workers AI requires a Cloudflare account and a one-time acceptance of the Meta
Llama licence. See [`worker/README.md`](worker/README.md).

### Test, typecheck, build

```bash
npm run typecheck
npm test
npm run build
npm run preview
```

## Deploy

### 1. Cloudflare Worker

```bash
npm run worker:deploy
```

- Accept the Llama licence once for the account (the Worker README has the
  exact request).
- No secrets are needed: the Worker uses the `AI` binding. Never put Cloudflare
  credentials in the frontend.
- Set `ALLOWED_ORIGINS` (and optionally `ALLOW_GITHUB_PAGES=false`) in
  `worker/wrangler.jsonc` for a strict CORS allowlist.

### 2. GitHub Pages

1. Push the repository.
2. Enable **Settings → Pages → Build and deployment → GitHub Actions**.
3. Add a repository variable `VITE_WATCHER_API_URL` with the deployed Worker URL
   (Settings → Secrets and variables → Actions → Variables).
4. Run the **Deploy to GitHub Pages** workflow (or push to `main`).

The workflow runs typecheck and tests, builds with the correct repository base
path, and deploys `dist`. Hash routing means no 404 fallback is required.

## Music & licensing

The app bundles 12 music tracks and 6 ambience layers, covering every slot.
Sources, authors and licences are listed in
[`public/audio/CREDITS.md`](public/audio/CREDITS.md): licensed Pixabay recordings
plus original tracks generated by the author with Treblo. Audio is compressed to
160 kbps (music) and 128 kbps (ambience) and loudness-normalised before shipping.

You can also attach local files from your own collection per slot; they stay in
IndexedDB and are never uploaded. Personal recordings can be used locally but
cannot be committed or served publicly without the rights.

The production pipeline (variants, stems, loudness targets, file budgets and
scaling) lives in [`docs/MUSIC_PIPELINE.md`](docs/MUSIC_PIPELINE.md);
ready-to-paste generation prompts are in
[`docs/MUSIC_PROMPTS.md`](docs/MUSIC_PROMPTS.md).

## Privacy & caching

- Pages are compressed in the browser (long edge 1700 px) and sent only to your
  Worker for inference.
- Images, translations, local audio and chat history live in IndexedDB on your
  device.
- No images, prompts, conversations or answers are stored server-side.
- Ask answers are never cached. Only Quick Translate results are cached locally
  (image + target language), and you can clear them in Settings.
- The service worker precaches the app shell only — never API responses, and
  never audio by default.

## Usage

The app estimates Workers AI consumption against the free allowance of **10,000
neurons per day** using published pricing. Estimates are stored locally and reset
at 00:00 UTC. The Cloudflare dashboard is the source of truth. Quick Translate
cache hits spend no tokens.

## Project documentation

- [`AGENTS.md`](AGENTS.md) — architecture, decisions, current status, limitations
  and instructions for the next development session.
- [`worker/README.md`](worker/README.md) — Cloudflare Worker setup and safeguards.
- [`public/audio/README.md`](public/audio/README.md) — audio slots, licensing and
  attribution.
- [`docs/MUSIC_PIPELINE.md`](docs/MUSIC_PIPELINE.md) — soundtrack strategy,
  variants, licensing decision and production pipeline.
- [`docs/MUSIC_PROMPTS.md`](docs/MUSIC_PROMPTS.md) — copy-paste Suno/Udio prompts
  for the six moods, the hero theme and the six ambience beds.

## License

MIT — see [`LICENSE`](LICENSE).
