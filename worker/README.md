# Beyond the Panels — AI Worker

Cloudflare Worker that proxies all inference to **Cloudflare Workers AI**:
Llama 4 Scout for image turns and Mistral Small 3.1 for text. The browser never
sees an API token.

## One-time setup

1. Install Wrangler (already a dev dependency at the repo root).
2. Authenticate: `npx wrangler login`.
3. Accept the model licences once for your account by running each model with
   `{"prompt":"agree"}`. E.g. from the Workers AI dashboard or:

   ```bash
   curl -X POST "https://api.cloudflare.com/client/v4/accounts/<ACCOUNT_ID>/ai/run/@cf/meta/llama-4-scout-17b-16e-instruct" \
     -H "Authorization: Bearer <API_TOKEN>" \
     -H "Content-Type: application/json" \
     -d '{"prompt":"agree"}'
   ```

## Local development

```bash
npm run worker:dev
```

Wrangler serves the Worker on `http://localhost:8787`. Point the frontend at it
with a `.env.local` file:

```bash
VITE_WATCHER_API_URL=http://localhost:8787
```

## Deploy

```bash
npm run worker:deploy
```

Then set the public Worker URL in the GitHub Pages build environment through the
repository variable `VITE_WATCHER_API_URL` (Settings → Secrets and variables →
Actions → Variables), or paste it in the app under **Settings → Watcher
backend**.

## Configuration

| Variable | Meaning |
| --- | --- |
| `VISION_MODEL` | Model for image turns (translation, page digest). Defaults to Llama 4 Scout. |
| `TEXT_MODEL` | Model for text-only chat. Defaults to Mistral Small 3.1. |
| `ALLOWED_ORIGINS` | Comma-separated exact origins allowed by CORS. |
| `ALLOW_GITHUB_PAGES` | `true` (default) allows any `https://*.github.io` origin. Set `false` and list exact origins for a tighter setup. |
| `MAX_REQUESTS_PER_DAY_PER_IP` | Best-effort daily cap per IP (default 120). |

Secrets: there are none. Inference uses the `AI` binding, so no API key is ever
stored in the repository or shipped to the browser.

## Safeguards

- Origin allowlist + preflight handling.
- Per-IP burst and daily limits (in-memory, per isolate; documented limitation).
- JSON body size limits and image MIME/size validation.
- Future/spoiler questions are blocked **before** inference.
- Narrative questions without user-confirmed progress return a clarification
  without spending tokens.
- Post-inference guard redacts sentences that leak future events and removes
  unconfirmed identifications in `page-only` mode.
- No prompt, image or answer is logged or persisted server-side.
