import type {
  AskRequestBody,
  ComicSuggestRequestBody,
  HealthResponseBody,
  TranslateRequestBody,
} from '../../shared/api'
import { API_ROUTES } from '../../shared/api'
import { TEXT_MODEL, VISION_MODEL, utcDayKey } from '../../shared/pricing'
import { APP_LIMITS, TRANSLATION_LANGUAGES, type TranslationLanguage } from '../../shared/types'
import { handleAsk } from './ask'
import { handleComicSuggest } from './comics'
import {
  HttpError,
  apiError,
  checkRateLimit,
  getClientIp,
  jsonResponse,
  readJsonBody,
  resolveCors,
  toErrorResponse,
  withCors,
  type Env,
} from './http'
import { handleTranslate } from './translate'
import { runVision } from './ai'

const BURST_LIMIT = 20
const BURST_WINDOW_MS = 60_000

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const cors = resolveCors(request, env)
    const url = new URL(request.url)
    const route = url.pathname

    if (request.method === 'OPTIONS') {
      if (!cors) return apiError(403, 'origin_not_allowed', 'This origin is not allowed to use the Watcher API.')
      return new Response(null, { status: 204, headers: cors })
    }

    if (!cors) {
      return apiError(403, 'origin_not_allowed', 'This origin is not allowed to use the Watcher API.')
    }

    try {
      if (route === '/v1/health' && request.method === 'GET') {
        const body: HealthResponseBody = {
          ok: true,
          service: 'beyond-the-panels-ai',
          model: env.VISION_MODEL ?? VISION_MODEL,
          textModel: env.TEXT_MODEL ?? TEXT_MODEL,
          freeNeuronsPerDay: 10_000,
          acceptImages: ['image/jpeg', 'image/png', 'image/webp'],
          limits: {
            maxImageBytes: APP_LIMITS.maxImageBytes,
            maxQuestionChars: APP_LIMITS.maxQuestionChars,
          },
        }
        return withCors(jsonResponse(body), cors)
      }

      if (route === '/v1/warmup' && request.method === 'POST') {
        const visionModel = env.VISION_MODEL ?? VISION_MODEL
        const textModel = env.TEXT_MODEL ?? TEXT_MODEL
        const [vision, text] = await Promise.all([
          runVision(env, {
            system: 'Reply with the single word OK.',
            user: 'ping',
            model: visionModel,
            maxTokens: 4,
            temperature: 0,
          }),
          runVision(env, {
            system: 'Reply with the single word OK.',
            user: 'ping',
            model: textModel,
            maxTokens: 4,
            temperature: 0,
          }),
        ])
        return withCors(
          jsonResponse({
            ok: true,
            model: visionModel,
            textModel,
            inferenceMs: Math.max(vision.inferenceMs, text.inferenceMs),
          }),
          cors,
        )
      }

      if ((route === '/v1/translate' || route === '/v1/ask') && request.method === 'POST') {
        const ip = getClientIp(request)
        const burst = checkRateLimit(`${ip}:burst`, BURST_LIMIT, BURST_WINDOW_MS)
        if (!burst.allowed) {
          return withCors(
            apiError(429, 'rate_limited', 'Too many requests. Wait a moment before trying again.', {
              'retry-after': String(burst.retryAfter),
            }),
            cors,
          )
        }

        const dailyLimit = Number(env.MAX_REQUESTS_PER_DAY_PER_IP ?? '120')
        const daily = checkRateLimit(`${ip}:${utcDayKey()}`, dailyLimit, 24 * 60 * 60 * 1000)
        if (!daily.allowed) {
          return withCors(
            apiError(429, 'daily_limit', 'This device reached its daily Watcher request limit.', {
              'retry-after': String(daily.retryAfter),
            }),
            cors,
          )
        }

        const rawBody = await readJsonBody(request)
        if (!rawBody || typeof rawBody !== 'object') {
          throw new HttpError(400, 'invalid_body', 'Expected a JSON object.')
        }

        if (route === '/v1/translate') {
          const body = rawBody as Partial<TranslateRequestBody>
          if (typeof body.image !== 'string') {
            throw new HttpError(400, 'missing_image', 'A page image is required.')
          }
          if (!TRANSLATION_LANGUAGES.includes(body.targetLanguage as TranslationLanguage)) {
            throw new HttpError(400, 'invalid_target_language', 'Unsupported target language.')
          }
          const { response } = await handleTranslate(env, body as TranslateRequestBody)
          return withCors(jsonResponse(response), cors)
        }

        const body = rawBody as Partial<AskRequestBody>
        if (typeof body.question !== 'string') {
          throw new HttpError(400, 'missing_question', 'A question is required.')
        }
        const response = await handleAsk(env, body as AskRequestBody)
        return withCors(jsonResponse(response), cors)
      }

      if (route === API_ROUTES.comicSuggest && request.method === 'POST') {
        const ip = getClientIp(request)
        const burst = checkRateLimit(`${ip}:burst`, BURST_LIMIT, BURST_WINDOW_MS)
        if (!burst.allowed) {
          return withCors(
            apiError(429, 'rate_limited', 'Too many requests. Wait a moment before trying again.', {
              'retry-after': String(burst.retryAfter),
            }),
            cors,
          )
        }

        const dailyLimit = Number(env.MAX_REQUESTS_PER_DAY_PER_IP ?? '120')
        const daily = checkRateLimit(`${ip}:${utcDayKey()}`, dailyLimit, 24 * 60 * 60 * 1000)
        if (!daily.allowed) {
          return withCors(
            apiError(429, 'daily_limit', 'This device reached its daily Watcher request limit.', {
              'retry-after': String(daily.retryAfter),
            }),
            cors,
          )
        }

        const rawBody = await readJsonBody(request)
        if (!rawBody || typeof rawBody !== 'object') {
          throw new HttpError(400, 'invalid_body', 'Expected a JSON object.')
        }

        // The title check lives in handleComicSuggest too; validating here keeps
        // the same "missing_*" funnel the other routes use.
        const body = rawBody as Partial<ComicSuggestRequestBody>
        if (typeof body.title !== 'string') {
          throw new HttpError(400, 'missing_title', 'Escribe al menos el título del cómic.')
        }
        const response = await handleComicSuggest(env, body as ComicSuggestRequestBody)
        return withCors(jsonResponse(response), cors)
      }

      return withCors(apiError(404, 'not_found', 'Unknown Watcher route.'), cors)
    } catch (error) {
      return withCors(toErrorResponse(error), cors)
    }
  },
} satisfies ExportedHandler<Env>
