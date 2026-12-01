# Beyond the Panels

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
- Audio is not bundled yet. Assign files from your own library in the app
  (stored in IndexedDB, never uploaded) or drop licensed files into
  `public/audio` — see [`public/audio/README.md`](public/audio/README.md).

### The Watcher

- **Quick Translate**: photograph up to eight pages, detect and translate the
  dialogue in reading order, keep character names and terms consistent across
  pages, and reuse translations locally without spending tokens twice.
- **Ask The Watcher**: ask about identities, dialogue, expressions, symbols,
  references and relationships visible in a page. Every answer separates what is
  **observed** from what is merely **identified**, and flags uncertainty.
- Move from a translated page to Ask with one click; the photograph and
  translation are already on-device.

### Design

An original **ink-and-halftone comic** language: Bangers display type, flat colour,
thick borders and hard offset shadows. Sound Dimension uses six large colour-coded
ambience panels with original vector art; The Watcher lives in a distinct cosmic
zone with speech-bubble translations. No Marvel artwork, characters or logos are
used. The mixer opens as a mobile-friendly bottom sheet.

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
- Cloudflare Workers + Workers AI (`@cf/meta/llama-3.2-11b-vision-instruct`)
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

## License

MIT — see [`LICENSE`](LICENSE).
