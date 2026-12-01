import { IMAGE_TOKEN_ESTIMATE, MODEL_PRICING, estimateNeurons, estimateTokens } from '../../shared/pricing'
import { HttpError, type Env } from './http'

export interface VisionRunInput {
  system: string
  user: string
  image?: string
  maxTokens: number
  temperature?: number
  jsonSchema?: { name: string; schema: Record<string, unknown> }
}

export interface VisionRunResult {
  text: string
  promptTokens: number
  completionTokens: number
  neurons: number
  estimated: boolean
}

/**
 * Single place where inference happens. The model is configurable through the
 * VISION_MODEL var so we can migrate without touching the UI or the policies.
 */
export async function runVision(env: Env, input: VisionRunInput): Promise<VisionRunResult> {
  const model = env.VISION_MODEL ?? MODEL_PRICING.id
  const messages: Array<{ role: 'system' | 'user'; content: string }> = [
    { role: 'system', content: input.system },
    { role: 'user', content: input.user },
  ]

  const basePayload: Record<string, unknown> = {
    messages,
    max_tokens: input.maxTokens,
    temperature: input.temperature ?? 0.2,
  }
  if (input.image) basePayload.image = input.image

  let response: unknown
  let usedSchema = false

  try {
    const payload = input.jsonSchema
      ? {
          ...basePayload,
          response_format: {
            type: 'json_schema',
            json_schema: { name: input.jsonSchema.name, strict: true, schema: input.jsonSchema.schema },
          },
        }
      : basePayload
    response = await env.AI.run(model as never, payload as never)
    usedSchema = Boolean(input.jsonSchema)
  } catch (error) {
    // Some Workers AI model/plan combinations reject json_schema. Retry once
    // without it and rely on the prompt + JSON extraction.
    if (input.jsonSchema) {
      try {
        response = await env.AI.run(model as never, basePayload as never)
        usedSchema = false
      } catch (retryError) {
        throw mapAiError(retryError)
      }
    } else {
      throw mapAiError(error)
    }
  }

  const record = (response ?? {}) as Record<string, unknown>
  const text =
    typeof record.response === 'string'
      ? record.response
      : typeof record.result === 'string'
        ? record.result
        : ''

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
    neurons: estimateNeurons(promptTokens, completionTokens),
    estimated,
  }
  // `usedSchema` is intentionally not returned: the fallback is transparent to
  // callers and output is always validated afterwards.
  void usedSchema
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
