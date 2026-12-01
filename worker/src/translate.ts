import type { TranslateRequestBody, TranslateResponseBody } from '../../shared/api'
import { mergeCharacters, mergeGlossary, normalizeTerm, sanitizeSession, sanitizeUserText } from '../../shared/policy'
import {
  TRANSLATION_LANGUAGES,
  type BubbleKind,
  type GlossaryEntry,
  type TranslationLanguage,
  type TranslationResult,
} from '../../shared/types'
import { estimateNeurons } from '../../shared/pricing'
import { HttpError, type Env } from './http'
import { extractJson, runVision } from './ai'
import { validateImage, type ValidatedImage } from './images'
import {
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
  const started = Date.now()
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
    temperature: 0.1,
  })

  let parsed = extractJson(run.text)
  let result = normalizeTranslation(parsed, targetLanguage, glossary)
  let promptTokens = run.promptTokens
  let completionTokens = run.completionTokens
  let estimated = run.estimated
  let inferenceMs = run.inferenceMs

  // Llama sometimes answers in prose despite the JSON instructions. A cheap
  // text-only repair pass is far better than making the user re-upload (and
  // cheaper than re-running vision on the image).
  if (!result) {
    try {
      const repair = await runVision(env, {
        system:
          'You convert a comic-page transcription into JSON. Return exactly one JSON object, no markdown and no prose. Shape: {"sourceLanguage":"","readingDirection":"ltr","bubbles":[{"order":1,"kind":"speech","speaker":"","original":"","translation":""}],"terminology":[{"source":"","target":"","kind":"term"}],"characters":[],"confidence":"medium","notes":""}. Copy the evidence faithfully; do not invent text or translations.',
        user: `Convert this transcription to the required JSON:\n\n${run.text.slice(0, 7000)}`,
        maxTokens: 1500,
        temperature: 0.1,
      })
      parsed = extractJson(repair.text)
      result = normalizeTranslation(parsed, targetLanguage, glossary)
      promptTokens += repair.promptTokens
      completionTokens += repair.completionTokens
      estimated = estimated || repair.estimated
      inferenceMs += repair.inferenceMs
    } catch {
      // Keep the original invalid-output error below.
    }
  }

  if (!result) {
    throw new HttpError(502, 'invalid_ai_output', 'The Watcher could not read this page clearly. Try a sharper photo.')
  }

  return {
    response: {
      ok: true,
      result,
      usage: {
        model: env.VISION_MODEL ?? '@cf/meta/llama-3.2-11b-vision-instruct',
        promptTokens,
        completionTokens,
        neurons: estimateNeurons(promptTokens, completionTokens),
        pricingVersion: '2026-12',
        estimated,
      },
      meta: {
        model: env.VISION_MODEL ?? '@cf/meta/llama-3.2-11b-vision-instruct',
        policy: 'translation-only',
        imageBytes: image.bytes,
        timings: { serverMs: Date.now() - started, inferenceMs },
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
  if (!raw) return null
  const candidate = Array.isArray(raw) ? raw.find((item) => item && typeof item === 'object') : raw
  if (!candidate || typeof candidate !== 'object') return null
  const value = candidate as Record<string, unknown>

  const bubblesRaw = Array.isArray(value.bubbles) ? value.bubbles : []
  const bubbles = bubblesRaw
    .filter((item): item is Record<string, unknown> => Boolean(item) && typeof item === 'object')
    .map((item, index) => {
      const original = typeof item.original === 'string' ? sanitizeUserText(item.original, 900) : ''
      const translation = typeof item.translation === 'string' ? sanitizeUserText(item.translation, 900) : ''
      const order = typeof item.order === 'number' && Number.isFinite(item.order) ? item.order : index + 1
      const kind = KINDS.includes(item.kind as BubbleKind) ? (item.kind as BubbleKind) : 'speech'
      const speakerRaw = typeof item.speaker === 'string' ? sanitizeUserText(item.speaker, 80) : undefined
      const speaker =
        speakerRaw && isPlausibleSpeaker(speakerRaw, original, translation) ? speakerRaw : undefined
      return { order, kind, speaker, original, translation }
    })
    .filter((bubble) => bubble.original || bubble.translation)
    .sort((a, b) => a.order - b.order)
    .slice(0, BUBBLE_LIMIT)
    .map((bubble, index) => ({ ...bubble, order: index + 1 }))

  const bubbleText = new Set(
    bubbles.flatMap((bubble) => [normalizeTerm(bubble.original), normalizeTerm(bubble.translation)]),
  )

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
  ).filter(
    (entry) =>
      entry.source.trim().length >= 3 &&
      entry.source.length <= 60 &&
      !/[.!?]$/.test(entry.source) &&
      entry.target.length <= 80,
  )

  const characters = mergeCharacters(
    (Array.isArray(value.characters) ? value.characters : []).filter(
      (item): item is string => typeof item === 'string',
    ),
    terminology.filter((entry) => entry.kind === 'character').map((entry) => entry.source),
  ).filter((name) => isPlausibleCharacter(name, bubbleText))

  const confidence =
    value.confidence === 'high' || value.confidence === 'medium' || value.confidence === 'low'
      ? value.confidence
      : 'medium'

  const notesRaw = typeof value.notes === 'string' ? sanitizeUserText(value.notes, 240) : ''
  const notes = notesRaw && !/^(?:none|n\/a|ninguno|ninguna)$/i.test(notesRaw) ? notesRaw : undefined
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
    notes,
  }
}

function isPlausibleSpeaker(speaker: string, original: string, translation: string): boolean {
  const clean = speaker.trim()
  if (!clean || clean.length > 40) return false
  if (/[.!?]$/.test(clean)) return false
  if (clean.split(/\s+/).length > 4) return false
  const normalized = normalizeTerm(clean)
  return normalized !== normalizeTerm(original) && normalized !== normalizeTerm(translation)
}

function isPlausibleCharacter(name: string, bubbleTexts: ReadonlySet<string>): boolean {
  const clean = name.trim()
  if (!clean || clean.length > 40) return false
  if (/[.!?,;:]$/.test(clean)) return false
  if (clean.split(/\s+/).length > 4) return false
  if (bubbleTexts.has(normalizeTerm(clean))) return false
  return true
}
