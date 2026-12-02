import {
  IMAGE_TOKEN_ESTIMATE,
  VISION_MODEL,
  estimateNeurons,
  estimateTokens,
} from '../../shared/pricing'
import { HttpError, type Env } from './http'

export interface VisionRunInput {
  system: string
  user: string
  image?: string
  maxTokens: number
  temperature?: number
  /** Overrides the model for this call (text vs vision routing). */
  model?: string
}

export interface VisionRunResult {
  text: string
  promptTokens: number
  completionTokens: number
  neurons: number
  estimated: boolean
  /** Wall-clock time spent inside the Workers AI call. */
  inferenceMs: number
}

/**
 * Single place where inference happens. Models are configurable through the
 * VISION_MODEL / TEXT_MODEL vars so we can migrate without touching the UI or
 * the policies.
 *
 * Image payloads are NOT portable: Llama 3.2 Vision takes a top-level `image`
 * field, while Scout and Mistral silently ignore it and answer without seeing
 * the page. Those two need OpenAI-style content parts, so the payload is built
 * per model family.
 */
const TOP_LEVEL_IMAGE_MODEL = /llama-3\.2.*vision|llava/i

export async function runVision(env: Env, input: VisionRunInput): Promise<VisionRunResult> {
  const model = input.model ?? env.VISION_MODEL ?? VISION_MODEL
  const messages: Array<{ role: 'system' | 'user'; content: string }> = [
    { role: 'system', content: input.system },
    { role: 'user', content: input.user },
  ]

  const basePayload: Record<string, unknown> = {
    max_tokens: input.maxTokens,
    temperature: input.temperature ?? 0.2,
  }

  if (input.image && !TOP_LEVEL_IMAGE_MODEL.test(model)) {
    basePayload.messages = [
      { role: 'system', content: input.system },
      {
        role: 'user',
        content: [
          { type: 'text', text: input.user },
          { type: 'image_url', image_url: { url: input.image } },
        ],
      },
    ]
  } else {
    basePayload.messages = messages
    if (input.image) basePayload.image = input.image
  }

  let response: unknown
  const inferenceStarted = Date.now()

  try {
    // No response_format: Llama 3.2 Vision ignores JSON schemas for replies of
    // this size and sometimes degrades into prose when they are sent. The
    // prompts demand a compact JSON/labelled shape and callers validate it.
    response = await env.AI.run(model as never, basePayload as never)
  } catch (error) {
    throw mapAiError(error)
  }
  const inferenceMs = Date.now() - inferenceStarted

  const record = (response ?? {}) as Record<string, unknown>
  const text = responseToText(record.response ?? record.result)

  if (!text.trim()) {
    throw new HttpError(502, 'empty_ai_response', 'The Watcher received an empty response. Please retry.')
  }

  const usage = (record.usage ?? {}) as Record<string, unknown>
  const reportedPrompt = typeof usage.prompt_tokens === 'number' ? usage.prompt_tokens : undefined
  const reportedCompletion = typeof usage.completion_tokens === 'number' ? usage.completion_tokens : undefined

  const promptTokens =
    reportedPrompt ??
    estimateTokens(input.system + input.user) + (input.image ? IMAGE_TOKEN_ESTIMATE : 0)
  const completionTokens = reportedCompletion ?? estimateTokens(text)
  const estimated = reportedPrompt === undefined || reportedCompletion === undefined

  return {
    text,
    promptTokens,
    completionTokens,
    neurons: estimateNeurons(promptTokens, completionTokens, model),
    estimated,
    inferenceMs,
  }
}

function mapAiError(error: unknown): HttpError {
  const message = error instanceof Error ? error.message : String(error)
  console.error('Workers AI error', message)

  if (/license|agree/i.test(message)) {
    return new HttpError(
      502,
      'model_license_required',
      'The Workers AI model licence has not been accepted for this account yet. Send {"prompt":"agree"} to the model once from the Cloudflare dashboard or API, then retry.',
    )
  }
  if (/neurons|quota|limit|exceeded/i.test(message)) {
    return new HttpError(429, 'ai_quota', 'The daily Workers AI allowance may be exhausted. Try again after 00:00 UTC.')
  }
  return new HttpError(502, 'ai_unavailable', 'The Watcher could not reach the vision model. Please try again.')
}

/** Extract the first JSON object from a model response, tolerating fences. */
export function extractJson(text: string): unknown {
  const cleaned = text
    .replace(/^\uFEFF/, '')
    .replace(/```(?:json)?/gi, '')
    .replace(/```/g, '')
    .trim()

  const direct = tryParse(cleaned)
  if (direct !== undefined) return direct

  const start = cleaned.indexOf('{')
  const end = cleaned.lastIndexOf('}')
  if (start >= 0 && end > start) {
    const slice = tryParse(cleaned.slice(start, end + 1))
    if (slice !== undefined) return slice
  }
  return null
}

function tryParse(value: string): unknown {
  try {
    return JSON.parse(value)
  } catch {
    return undefined
  }
}

/**
 * Workers AI can return a plain string, a parsed object, or an array of
 * content objects for the same model. Normalise all of them to text before
 * extraction so a valid JSON payload is never discarded as "empty".
 */
function responseToText(value: unknown): string {
  if (typeof value === 'string') return value
  if (Array.isArray(value)) {
    const strings = value.filter((item): item is string => typeof item === 'string')
    if (strings.length === value.length && strings.length > 0) return strings.join('\n')
    return JSON.stringify(value.length === 1 ? value[0] : value)
  }
  if (value && typeof value === 'object') return JSON.stringify(value)
  return ''
}
