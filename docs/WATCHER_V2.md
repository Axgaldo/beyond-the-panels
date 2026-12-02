# The Watcher v2 — chat-first plan

Notes from the owner (2026-12-02) and the diagnosis behind them. This replaces the
"page-first workspace + reading session form" model with a normal, auto-saved
chat that can optionally look at a page.

## 1. Diagnosis: symptom → cause

| Symptom | Cause | Where |
| --- | --- | --- |
| "I was eight" → "Yo era ocho" | No guidance for age/idiom expressions; Llama 3.2 11B translates literally | `worker/src/prompts.ts` `TRANSLATION_SYSTEM` |
| First answer is slow | Cold start + ~7k image tokens + 12–15 s inference | `worker/src/ai.ts`, measured in `AGENTS.md` §6.4 |
| "ANSWER: direct response, 2-5 sentences…" shown as the answer | The instruction sits **inside** the label, so the model echoes it | `worker/src/prompts.ts` line 36 |
| It says it knows nothing about Daredevil | The epistemic contract forbids any knowledge not visible in the image or confirmed in CONTEXT | `WATCHER_SYSTEM` rules 1 and 3 |
| It refuses to answer without a photo | The pre-inference gate requires image/translation/digest | `shared/policy.ts` `evaluateAskGate` |
| Chat is tied to a page | Messages are filtered by `imageId`; no page means no thread | `WatcherPage.tsx` |
| Reading sessions feel like a form | `ReadingSession` (glossary, characters, reveal, position) is edited in Reading and required by the gate | `store/sessions.ts`, `ReadingPage.tsx` |

Two of these are bugs and were fixed now: the label echo (prompt + parser guard,
with a test) and the image lightbox. The rest are design decisions.

## 2. Target behaviour

1. Open the Watcher and type. No photo required.
2. A conversation is created on the first message, auto-titled, auto-saved.
3. You can attach a page at any point. It is analysed **once**; the result is a
   compact digest reused for later questions, across reloads.
4. General comics knowledge is available for background (creators, era,
   terminology, who a character is) but never for plot beyond what you have read.
5. No forms. If you say "voy por el número 12", that is context, not a field.
6. Tap the page to see it full size.

## 3. Conversations instead of sessions

New IndexedDB store:

```ts
interface Conversation {
  id: string
  title: string            // auto-generated from the first exchange
  createdAt: number
  updatedAt: number
  messages: ChatMessage[]  // persisted on every turn, debounced
  pageIds: string[]        // attached pages, optional
}
```

- `ChatMessage.imageId` becomes optional; a message without a page is valid.
- The chat pane no longer filters by page: one thread shows everything.
- The Reading page becomes optional: keep the reading position/reveal controls as
  advanced settings, but the Watcher never blocks on them.
- Migrate existing chats (`chat-<sessionId>`) into one conversation per session on
  first load; keep the old table until the migration is verified.

## 4. Image once, digest forever

Today the client already avoids resending the image after the first answer, but
the digest lives only in memory (`digestsRef`) and dies on reload.

- After the first analysis, store `{ imageId, translation, digest, terms,
  createdAt }` in IndexedDB, keyed by the image hash.
- The digest is a bounded, schematic block (~150–300 tokens): page type, visible
  characters, actions, quoted captions, terminology, open questions.
- Later turns send digest + last N turns + the question. No image.
- The image is resent only when: the user taps "volver a mirar", the question
  needs a pixel-level detail the digest lacks, or the page changed.
- The client shows a "página analizada" chip with the option to re-scan.

## 5. Knowledge scope (product decision)

Two modes, per conversation, default **Contexto**:

| Mode | Allowed | Still blocked |
| --- | --- | --- |
| **Lo que veo** (today's behaviour) | The page, its digest, confirmed facts | Anything else |
| **Contexto** | Visible page + general background: creators, publication era, character roles, terminology, what a word or object is | Future events, deaths, twists, endings, "what happens next", secret identities, any plot beyond the reader's stated position |

Why it needs care: "who is X" can spoil a death. The rule is: background and
publication facts are free; plot events require the reader to say where they are.
The gate keeps `asksAboutFuture` as a hard refusal, and the output guard gains
patterns for deaths/reveals/secret identities.

This deliberately relaxes the original "never use general Marvel knowledge" rule.
It is the trade the owner asked for: usefulness over absolute silence, with the
future still gated. Record it in `AGENTS.md` if approved.

## 6. Model and latency

**Measured (2026-12-02):** see [`MODEL_BENCHMARK.md`](MODEL_BENCHMARK.md). Summary:
Scout sees pages best (OCR + identification) at ~2k image tokens; Mistral has the
most natural Spanish and is the fastest at text; Llama 3.2 11B uses 6.7k image
tokens and produces calques.

**Decision: route by input.**

| Turn | Model |
| --- | --- |
| With an image (translation draft, digest, visual question) | `@cf/meta/llama-4-scout-17b-16e-instruct` |
| Text-only chat | `@cf/mistralai/mistral-small-3.1-24b-instruct` |
| Optional polish of the Spanish translation | Mistral, text-only |

Critical: Scout and Mistral **ignore the top-level `image` field** and answer
anyway. `runVision` must use OpenAI-style content parts for them and keep the old
payload for Llama 3.2 vision. A blind `VISION_MODEL` swap would ship confident
hallucinations.

Latency work independent of the model:

- Warm the model when the Watcher route mounts (one tiny request) so the first
  real question does not pay the cold start.
- Keep `max_tokens` around 500–750 for chat.
- Show elapsed time in the thinking state ("analizando la página…").
- Never send the image twice for the same page (see §4).

If Cloudflare quality still disappoints on real sessions, the next lever is a
direct provider (xAI or Mistral API) with a key in the Worker; not before.

## 7. Translation quality

Prompt changes, independent of the model:

- Translate meaning, not words: idioms, ages, measures, contractions, slang.
- Explicit examples: "I was eight" → "Tenía ocho años" (not "Yo era ocho").
- Keep register and tone; do not add or remove information.
- Keep proper nouns from the glossary.
- `temperature` 0.1 and no creative latitude.

If quality is still poor with the new model, add a second cheap pass that only
reviews the Spanish for calques, without the image.

## 8. UI

- Chat column first; the page is an optional attachment chip.
- Lightbox on tap (done).
- Watcher sigil as a very low-opacity watermark behind the thread (pending).
- Conversation list with automatic titles, delete and search (later).
- Sound page gets a direct, player-first layout in the next iteration (owner
  deferred it; do not touch it as part of the Watcher work).

## 9. Phases

| Phase | Work | Result |
| --- | --- | --- |
| P0 (done) | Label-echo fix + test, image lightbox | Two visible bugs gone |
| P1 (done) | Model routing Scout/Mistral, payload adapter, warm-up, translation prompt + polish | Faster, better Spanish |
| P2 (done) | Chat without a page, auto-saved, Chats picker with auto-titles | Normal chat |
| P3 (done) | Page + digest persisted per conversation; image re-sent only on demand | Image once, cheaper turns |
| P4 (done) | Contexto default, gate/guard updates, Reading removed | General knowledge with spoiler limits |
| P5 | Watermark, polish | Visual identity |

## 10. Decisions (owner, 2026-12-02)

1. Reliability first: switching models is approved even at higher cost.
2. **Contexto** is the default; the strict mode stays as an option.
3. The Reading page is removed. An optional, collapsed panel for characters,
   comics and locations can live next to the conversation picker later.
4. Sound layout is deferred to the next iteration.

Still open: whether to add the text-only Spanish polish pass after the Scout draft.
