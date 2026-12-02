/**
 * Workers AI pricing snapshot used for local, estimated usage monitoring.
 * Source: https://developers.cloudflare.com/workers-ai/platform/pricing/
 * Updated 2026-12. Estimates are labelled as such in the UI; the Cloudflare
 * dashboard remains the source of truth.
 *
 * Cloudflare bills $0.011 per 1,000 neurons ($11 per million). The per-model
 * neuron rates below are derived from the published $/million-token prices:
 * neurons per token = dollars per token / 0.000011.
 */

/** Image turns: OCR, translation and page identification. */
export const VISION_MODEL = '@cf/meta/llama-4-scout-17b-16e-instruct'
/** Text-only chat over a page digest. */
export const TEXT_MODEL = '@cf/mistralai/mistral-small-3.1-24b-instruct'
/** Kept for reference and as the fallback when a model id is unknown. */
export const LEGACY_VISION_MODEL = '@cf/meta/llama-3.2-11b-vision-instruct'

const RATES: Record<string, { input: number; output: number }> = {
  [VISION_MODEL]: { input: 24_545, output: 77_273 },
  [TEXT_MODEL]: { input: 31_909, output: 50_455 },
  [LEGACY_VISION_MODEL]: { input: 4_410, output: 61_493 },
}

export const MODEL_PRICING = {
  id: VISION_MODEL,
  label: 'Llama 4 Scout + Mistral',
  neuronsPerMillionInputTokens: RATES[VISION_MODEL].input,
  neuronsPerMillionOutputTokens: RATES[VISION_MODEL].output,
  freeNeuronsPerDay: 10_000,
  pricingVersion: '2026-12',
} as const

/**
 * Vision inputs are billed as tokens. Exact image tokenisation depends on the
 * image and the model's tiling; this constant is used only when the model does
 * not report usage, to keep the local monitor honest about being an estimate.
 */
export const IMAGE_TOKEN_ESTIMATE = 3000

export function estimateTokens(text: string): number {
  // ~4 characters per token is a reliable rough estimate for English/Spanish.
  return Math.max(1, Math.ceil(text.length / 4))
}

export function estimateNeurons(
  inputTokens: number,
  outputTokens: number,
  model: string = MODEL_PRICING.id,
): number {
  const rates = RATES[model] ?? {
    input: MODEL_PRICING.neuronsPerMillionInputTokens,
    output: MODEL_PRICING.neuronsPerMillionOutputTokens,
  }
  const input = (inputTokens * rates.input) / 1_000_000
  const output = (outputTokens * rates.output) / 1_000_000
  return Math.round((input + output) * 100) / 100
}

export function modelLabel(model: string): string {
  if (model === VISION_MODEL) return 'Llama 4 Scout'
  if (model === TEXT_MODEL) return 'Mistral Small 3.1'
  if (model === LEGACY_VISION_MODEL) return 'Llama 3.2 11B'
  return model
}

export function utcDayKey(date = new Date()): string {
  return date.toISOString().slice(0, 10)
}
