import type { TranslateRequestBody, TranslateResponseBody } from '../../shared/api'
import { mergeCharacters, mergeGlossary, sanitizeSession, sanitizeUserText } from '../../shared/policy'
import {
  TRANSLATION_LANGUAGES,
  type BubbleKind,
  type GlossaryEntry,
  type TranslationLanguage,
  type TranslationResult,
} from '../../shared/types'
import { HttpError, type Env } from './http'
import { extractJson, runVision } from './ai'
import { validateImage, type ValidatedImage } from './images'
import {
  TRANSLATION_JSON_SCHEMA,
  TRANSLATION_SYSTEM,
  buildTranslationUserPrompt,
} from './prompts'

const KINDS: BubbleKind[] = ['speech', 'thought', 'caption', 'sound', 'sign']
const BUBBLE_LIMIT = 40

/**
 * Quick Translate is deliberately translation-only: no narrative analysis,
 * no character essays. The output is normalised so the UI can trust it.
 */
export async function handleTranslate(
  env: Env,
  body: TranslateRequestBody,
): Promise<{ response: TranslateResponseBody; image: ValidatedImage }> {
  const targetLanguage = body.targetLanguage
  if (!TRANSLATION_LANGUAGES.includes(targetLanguage)) {
    throw new HttpError(400, 'invalid_target_language', 'Unsupported target language.')
  }

  const image = validateImage(body.image)
  const session = sanitizeSession(body.session)
  const glossary = mergeGlossary(session.glossary, [])
  const pageHint =
    typeof body.pageHint === 'number' && Number.isFinite(body.pageHint) ? Math.min(Math.max(1, body.pageHint), 9999) : undefined

  const userPrompt = buildTranslationUserPrompt({
    targetLanguage,
    sourceLanguage: typeof body.sourceLanguage === 'string' ? sanitizeUserText(body.sourceLanguage, 40) : undefined,
    glossary,
    characters: session.charactersMet,
    pageHint,
  })

  const run = await runVision(env, {
    system: TRANSLATION_SYSTEM,
    user: userPrompt,
    image: image.dataUrl,
    maxTokens: 1500,
    temperature: 0.15,
    jsonSchema: TRANSLATION_JSON_SCHEMA,
  })

  const parsed = extractJson(run.text)
  const result = normalizeTranslation(parsed, targetLanguage, glossary)

  if (!result) {
    throw new HttpError(502, 'invalid_ai_output', 'The Watcher could not read this page clearly. Try a sharper photo.')
  }

  return {
    response: {
      ok: true,
      result,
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
        policy: 'translation-only',
        imageBytes: image.bytes,
      },
    },
    image,
  }
}

export function normalizeTranslation(
  raw: unknown,
  targetLanguage: TranslationLanguage,
  existingGlossary: readonly GlossaryEntry[],
): TranslationResult | null {
  if (!raw || typeof raw !== 'object') return null
  const value = raw as Record<string, unknown>

  const bubblesRaw = Array.isArray(value.bubbles) ? value.bubbles : []
  const bubbles = bubblesRaw
    .filter((item): item is Record<string, unknown> => Boolean(item) && typeof item === 'object')
    .map((item, index) => {
      const original = typeof item.original === 'string' ? sanitizeUserText(item.original, 900) : ''
      const translation = typeof item.translation === 'string' ? sanitizeUserText(item.translation, 900) : ''
      const order = typeof item.order === 'number' && Number.isFinite(item.order) ? item.order : index + 1
      const kind = KINDS.includes(item.kind as BubbleKind) ? (item.kind as BubbleKind) : 'speech'
      const speaker = typeof item.speaker === 'string' ? sanitizeUserText(item.speaker, 80) : undefined
      return { order, kind, speaker, original, translation }
    })
    .filter((bubble) => bubble.original || bubble.translation)
    .sort((a, b) => a.order - b.order)
    .slice(0, BUBBLE_LIMIT)
    .map((bubble, index) => ({ ...bubble, order: index + 1 }))

  const terminologyRaw = Array.isArray(value.terminology) ? value.terminology : []
  const terminology = mergeGlossary(
    existingGlossary,
    terminologyRaw
      .filter((item): item is Record<string, unknown> => Boolean(item) && typeof item === 'object')
      .map((item) => ({
        source: typeof item.source === 'string' ? sanitizeUserText(item.source, 80) : '',
        target: typeof item.target === 'string' ? sanitizeUserText(item.target, 80) : '',
        kind: (item.kind === 'character' || item.kind === 'place' || item.kind === 'term'
          ? item.kind
          : 'term') as GlossaryEntry['kind'],
      }))
      .filter((entry) => entry.source && entry.target),
  )

  const characters = mergeCharacters(
    [],
    (Array.isArray(value.characters) ? value.characters : []).filter(
      (item): item is string => typeof item === 'string',
    ),
  )

  const confidence =
    value.confidence === 'high' || value.confidence === 'medium' || value.confidence === 'low'
      ? value.confidence
      : 'medium'

  const notes = typeof value.notes === 'string' ? sanitizeUserText(value.notes, 240) : undefined

  return {
    sourceLanguage:
      typeof value.sourceLanguage === 'string' && value.sourceLanguage.trim()
        ? sanitizeUserText(value.sourceLanguage, 40)
        : 'Unknown',
    targetLanguage,
    readingDirection: value.readingDirection === 'rtl' ? 'rtl' : 'ltr',
    bubbles,
    terminology,
    characters,
    confidence,
    notes: notes || undefined,
  }
}
