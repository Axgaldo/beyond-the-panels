import type { TranslateRequestBody, TranslateResponseBody } from '../../shared/api'
import { mergeCharacters, mergeGlossary, normalizeTerm, sanitizeSession, sanitizeUserText } from '../../shared/policy'
import {
  LANGUAGE_NAMES,
  TRANSLATION_LANGUAGES,
  type BubbleKind,
  type GlossaryEntry,
  type TranslationLanguage,
  type TranslationResult,
} from '../../shared/types'
import { estimateNeurons, TEXT_MODEL, VISION_MODEL } from '../../shared/pricing'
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
  const model = env.VISION_MODEL ?? VISION_MODEL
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
    model,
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
        model: env.TEXT_MODEL ?? TEXT_MODEL,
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

  // Second pass, text only: the vision model reads the lettering; the text
  // model rewrites the target language so it sounds native instead of literal.
  const polished = await polishTranslations(env, result, targetLanguage)
  if (polished.result) result = polished.result
  promptTokens += polished.promptTokens
  completionTokens += polished.completionTokens
  inferenceMs += polished.inferenceMs

  return {
    response: {
      ok: true,
      result,
      usage: {
        model,
        promptTokens,
        completionTokens,
        neurons: estimateNeurons(promptTokens, completionTokens, model),
        pricingVersion: '2026-12',
        estimated,
      },
      meta: {
        model,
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

interface PolishOutcome {
  result: TranslationResult | null
  promptTokens: number
  completionTokens: number
  inferenceMs: number
}

/**
 * The vision model reads the page; this cheap text pass makes the target
 * language sound native. Failures fall back to the draft silently.
 */
async function polishTranslations(
  env: Env,
  result: TranslationResult,
  targetLanguage: TranslationLanguage,
): Promise<PolishOutcome> {
  const none: PolishOutcome = { result: null, promptTokens: 0, completionTokens: 0, inferenceMs: 0 }
  if (result.bubbles.length === 0) return none

  const language = LANGUAGE_NAMES[targetLanguage] ?? targetLanguage
  const items = result.bubbles.map((bubble) => ({ i: bubble.order, t: bubble.translation, k: bubble.kind }))

  try {
    const run = await runVision(env, {
      model: env.TEXT_MODEL ?? TEXT_MODEL,
      system: `You are a copy editor for comic translations into ${language}. Rewrite each translation so it reads naturally to a native reader: fix calques, literal idioms and unnatural word order, but keep the meaning, the tone, the names and the level of formality identical. If k is "sound", keep t exactly as it is: onomatopoeia is not translated. Do not add or remove information. Keep the same number of items and the same ids. Return JSON only: {"items":[{"i":1,"t":"..."}]}.`,
      user: JSON.stringify(items),
      maxTokens: 1200,
      temperature: 0.2,
    })

    const parsed = extractJson(run.text)
    const list =
      parsed && typeof parsed === 'object' ? (parsed as { items?: unknown }).items : undefined
    const replacements = new Map<number, string>()
    if (Array.isArray(list)) {
      for (const entry of list) {
        if (!entry || typeof entry !== 'object') continue
        const record = entry as { i?: unknown; t?: unknown }
        if (typeof record.i !== 'number' || typeof record.t !== 'string') continue
        const text = sanitizeUserText(record.t, 600)
        if (text) replacements.set(record.i, text)
      }
    }

    const usage = {
      promptTokens: run.promptTokens,
      completionTokens: run.completionTokens,
      inferenceMs: run.inferenceMs,
    }
    if (replacements.size === 0) return { ...none, ...usage }

    return {
      result: {
        ...result,
        bubbles: result.bubbles.map((bubble) =>
          replacements.has(bubble.order)
            ? { ...bubble, translation: replacements.get(bubble.order) as string }
            : bubble,
        ),
      },
      ...usage,
    }
  } catch {
    return none
  }
}
