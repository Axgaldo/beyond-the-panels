# Workers AI benchmark — The Watcher

Measured on 2026-12-02 with the owner's own pages from `comic-examples/`, through a
throwaway Worker using the account's real `AI` binding. Three models, same prompts,
same images, temperature 0.1–0.2.

## Method

| Page | What it tests |
| --- | --- |
| `moon kingth spidey.jpg` | flat page, two English bubbles, character identification, a joke |
| `immortal hulk 2.jpg` | photographed and rotated spread, painted art, onomatopoeia |
| `daredevil brubaker (creo).jpg` | already in Spanish; not used for translation |

Tasks: translate a page to Spanish (JSON contract), identify characters and series,
answer a general-knowledge question (Daredevil / Brubaker), and translate the
sentence "I was eight".

## Payload finding (critical)

- `@cf/meta/llama-3.2-11b-vision-instruct` accepts the top-level `image` field.
- **Scout and Mistral ignore the top-level `image` and answer anyway.** With the
  current payload they returned confident text with 100–268 prompt tokens and no
  image: Scout invented "Mary Jane"; Mistral invented Batman and Alfred.
- They only see the image with OpenAI-style content parts:

```js
messages: [{ role: 'user', content: [
  { type: 'text', text: prompt },
  { type: 'image_url', image_url: { url: dataUrl } },
]}]
```

A naive `VISION_MODEL` swap would have shipped silent, confident hallucinations.
`runVision` must build the payload per model family.

## Results

| | Llama 3.2 11B | Llama 4 Scout | Mistral Small 3.1 |
| --- | --- | --- | --- |
| Image tokens (page) | 6,671–6,719 | 1,762–2,733 | 1,294–2,620 |
| Vision latency (warm) | 4.1–5.7 s | 6.5–10.5 s | 5.1–5.5 s |
| Text latency | 1.1–2.9 s | 0.8–4.5 s | 0.5–1.8 s |
| JSON contract | dropped every `translation` field once | valid | valid (wrapped in fences) |
| OCR fidelity | good, merged one bubble | best (kept caps, exact wording) | good on the flat page, misread the hard one |
| Spanish quality | "Jórate… no caeré por eso" (calque + misspelling) | "Vete… no caigo en esa otra vez" (stiff) | "Lárgate… no voy a caer en eso otra vez" (natural) |
| Proper names | kept in English | kept in English | localised (Caballero Luna, Surfista Plateado) |
| "I was eight" | "Tengo" / "Tenía" | "Tenía" (after prompt fix) | "Tenía" |
| Identify Moon Knight page | Moon Knight + Spider-Man ✓ | Moon Knight + Silver Surfer + Spider-Man ✓ | Silver Surfer + Spider-Man ✗ |
| General knowledge (Daredevil) | correct, concise | correct, adds Everett/1964 | correct |
| Price | current | $0.27/M in, $0.85/M out | $0.351/M in, $0.555/M out |

Reading the table: no model wins everything, but the split is clean.

- **Spanish and speed:** Mistral.
- **OCR and identification:** Scout.
- **Knowledge from an image:** Llama, at 4–5× the image tokens.

The "I was eight" failure is reproducible on Llama and disappears on Scout and
Mistral once the prompt says "translate meaning, not words" and gives the example.
So the translation prompt fix is worth keeping regardless of the model.

## Recommendation

Route by input, not one model for everything:

| Turn | Model |
| --- | --- |
| Anything with an image (translation draft, page digest, visual question) | `@cf/meta/llama-4-scout-17b-16e-instruct` |
| Text-only chat over a digest | `@cf/mistralai/mistral-small-3.1-24b-instruct` |
| Optional: polish the Spanish translations after the Scout draft | Mistral, text-only, no image |

Why: the image is sent once, so Scout's slower pass is paid once per page; the many
follow-up turns get Mistral's speed and Spanish. If the polish pass is added, the
reader gets Scout's OCR and Mistral's phrasing for ~200 extra tokens.

## Alternatives considered

- **xAI (Grok) or the Mistral API directly:** technically fine, but requires an API
  key stored in the Worker, a second provider, and its own rate limits and billing.
  Cloudflare keeps one binding, zero secrets and the same deploy. Worth revisiting
  only if this benchmark proves insufficient on real reading sessions.
- **Llama 3.2 90B vision:** not offered in the account's model list (only 11B).

## Limitations

- Five pages, one reader, one session. OCR on curved, glossy photos remains the
  weak point for every model.
- Warm numbers; cold start adds several seconds to the first call, which is why the
  warm-up on route mount matters.
- Mistral's localised names are good Spanish but need the glossary to stay
  consistent across pages; Scout keeps English names, which is safer for a Marvel
  reader but inconsistent with the Spanish edition.
