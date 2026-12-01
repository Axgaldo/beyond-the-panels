/**
 * Workers AI pricing snapshot used for local, estimated usage monitoring.
 * Source: https://developers.cloudflare.com/workers-ai/platform/pricing/
 * Updated 2026-12. Estimates are labelled as such in the UI; the Cloudflare
 * dashboard remains the source of truth.
 */

export const VISION_MODEL = '@cf/meta/llama-3.2-11b-vision-instruct'

export const MODEL_PRICING = {
  id: VISION_MODEL,
  label: 'Llama 3.2 11B Vision Instruct',
  neuronsPerMillionInputTokens: 4410,
  neuronsPerMillionOutputTokens: 61493,
  freeNeuronsPerDay: 10_000,
  pricingVersion: '2026-12',
} as const

/**
 * Vision inputs are billed as tokens. Exact image tokenisation depends on the
 * image and the model's tiling; this conservative constant is used only to
 * keep the local monitor honest about being an estimate.
 */
export const IMAGE_TOKEN_ESTIMATE = 1400

export function estimateTokens(text: string): number {
  // ~4 characters per token is a reliable rough estimate for English/Spanish.
  return Math.max(1, Math.ceil(text.length / 4))
}

export function estimateNeurons(inputTokens: number, outputTokens: number): number {
  const input = (inputTokens * MODEL_PRICING.neuronsPerMillionInputTokens) / 1_000_000
  const output = (outputTokens * MODEL_PRICING.neuronsPerMillionOutputTokens) / 1_000_000
  return Math.round((input + output) * 100) / 100
}

export function utcDayKey(date = new Date()): string {
  return date.toISOString().slice(0, 10)
}
