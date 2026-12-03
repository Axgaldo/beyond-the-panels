import type {
  ComicSuggestion,
  GlossaryEntry,
  ReadingSession,
  TranslationLanguage,
  TranslationResult,
  UsageEstimate,
  WatcherAnswer,
  SpoilerGate,
} from './types'

export interface ApiErrorBody {
  ok: false
  code: string
  message: string
}

export interface TranslateRequestBody {
  image: string
  targetLanguage: TranslationLanguage
  sourceLanguage?: string
  pageHint?: number
  session: ReadingSession
}

export interface TranslateResponseBody {
  ok: true
  result: TranslationResult
  usage: UsageEstimate
  meta: {
    model: string
    policy: 'translation-only'
    imageBytes: number
    timings: { serverMs: number; inferenceMs: number }
  }
}

export interface AskRequestBody {
  question: string
  /** Data URL. Omit for follow-ups that rely on the already analysed page. */
  image?: string
  /** A translation the client already has for this image (compact summary). */
  translationSummary?: string
  /** Compact notes from the first analysis, reused for text-only follow-ups. */
  pageDigest?: string
  /** Confirmed library entry metadata, when the conversation is linked to a comic. */
  comicContext?: string
  session: ReadingSession
  recentTurns?: Array<{ role: 'user' | 'watcher'; text: string }>
}

export interface AskResponseBody {
  ok: true
  answer: WatcherAnswer
  gate: SpoilerGate
  usage: UsageEstimate
  meta: {
    model: string
    usedImage: boolean
    usedTranslation: boolean
    timings: { serverMs: number; inferenceMs: number }
  }
}

export interface ExplainGateBody {
  ok: true
  gate: SpoilerGate
  localizedHint: string
}

export interface HealthResponseBody {
  ok: true
  service: string
  model: string
  textModel: string
  freeNeuronsPerDay: number
  acceptImages: string[]
  limits: { maxImageBytes: number; maxQuestionChars: number }
}

export interface GlossaryUpdate {
  glossary: GlossaryEntry[]
}

export interface ComicSuggestRequestBody {
  title: string
  authors?: string[]
  year?: number
  isbn?: string
}

export interface ComicSuggestResponseBody {
  ok: true
  suggestion: ComicSuggestion
  usage: UsageEstimate
  meta: { model: string; timings: { serverMs: number; inferenceMs: number } }
}

export const API_ROUTES = {
  health: '/v1/health',
  translate: '/v1/translate',
  ask: '/v1/ask',
  warmup: '/v1/warmup',
  comicSuggest: '/v1/comic-suggest',
} as const
