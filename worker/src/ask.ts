import type { AskRequestBody, AskResponseBody } from '../../shared/api'
import {
  evaluateAskGate,
  guardWatcherAnswer,
  parseWatcherAnswer,
  parseWatcherAnswerText,
  sanitizeSession,
  sanitizeUserText,
} from '../../shared/policy'
import { APP_LIMITS, type WatcherAnswer } from '../../shared/types'
import { extractJson, runVision } from './ai'
import { HttpError, type Env } from './http'
import { validateImage } from './images'
import { buildWatcherSystem, buildWatcherUserPrompt } from './prompts'

export async function handleAsk(
  env: Env,
  body: AskRequestBody,
): Promise<AskResponseBody> {
  const started = Date.now()
  const question = sanitizeUserText(typeof body.question === 'string' ? body.question : '')
  if (!question) {
    throw new HttpError(400, 'empty_question', 'Ask a question about the page first.')
  }

  const session = sanitizeSession(body.session)
  const image = body.image ? validateImage(body.image) : undefined
  const translationSummary = body.translationSummary
    ? sanitizeUserText(body.translationSummary, 3500)
    : undefined
  const pageDigest = body.pageDigest ? sanitizeUserText(body.pageDigest, 2500) : undefined

  const gate = evaluateAskGate({
    question,
    hasImage: Boolean(image),
    hasTranslation: Boolean(translationSummary),
    hasEstablishedPage: Boolean(pageDigest && pageDigest.length > 20),
    session,
  })

  if (gate.decision !== 'answer') {
    // No inference call: this is both a safety decision and a token saving.
    return {
      ok: true,
      answer: {
        answer: '',
        observations: [],
        identifications: [],
        basis: 'unconfirmed',
        spoilerRisk: 'none',
      },
      gate,
      usage: {
        model: env.VISION_MODEL ?? '@cf/meta/llama-3.2-11b-vision-instruct',
        promptTokens: 0,
        completionTokens: 0,
        neurons: 0,
        pricingVersion: '2026-12',
        estimated: true,
      },
      meta: {
        model: env.VISION_MODEL ?? '@cf/meta/llama-3.2-11b-vision-instruct',
        usedImage: false,
        usedTranslation: Boolean(translationSummary),
        timings: { serverMs: 0, inferenceMs: 0 },
      },
    }
  }

  const recentTurns = (Array.isArray(body.recentTurns) ? body.recentTurns : [])
    .slice(-APP_LIMITS.maxRecentTurns)
    .map((turn) => ({
      role: turn.role === 'watcher' ? ('watcher' as const) : ('user' as const),
      text: sanitizeUserText(String(turn.text ?? ''), APP_LIMITS.maxTurnChars),
    }))
    .filter((turn) => turn.text.length > 0)

  const run = await runVision(env, {
    system: buildWatcherSystem(session),
    user: buildWatcherUserPrompt({
      question,
      translationSummary,
      pageDigest,
      recentTurns,
      hasImage: Boolean(image),
    }),
    image: image?.dataUrl,
    maxTokens: 750,
    temperature: 0.25,
  })

  const parsed =
    parseWatcherAnswer(extractJson(run.text)) ?? parseWatcherAnswerText(run.text)
  if (!parsed) {
    throw new HttpError(502, 'invalid_ai_output', 'The Watcher could not compose a reliable answer. Please retry.')
  }

  const guarded = guardWatcherAnswer(parsed, { session, question })

  return {
    ok: true,
    answer: sanitizeWatcherAnswer(guarded.answer),
    gate: guarded.gate,
    usage: {
      model: env.VISION_MODEL ?? '@cf/meta/llama-3.2-11b-vision-instruct',
      promptTokens: run.promptTokens,
      completionTokens: run.completionTokens,
      neurons: run.neurons,
      pricingVersion: '2026-12',
      estimated: run.estimated,
    },
    meta: {
      model: env.VISION_MODEL ?? '@cf/meta/llama-3.2-11b-vision-instruct',
      usedImage: Boolean(image),
      usedTranslation: Boolean(translationSummary),
      timings: { serverMs: Date.now() - started, inferenceMs: run.inferenceMs },
    },
  }
}

function sanitizeWatcherAnswer(answer: WatcherAnswer): WatcherAnswer {
  return {
    ...answer,
    answer: answer.answer.slice(0, 2400),
    observations: answer.observations.slice(0, 8),
    identifications: answer.identifications.slice(0, 6),
    suggestedQuestions: (answer.suggestedQuestions ?? []).slice(0, 3),
  }
}
