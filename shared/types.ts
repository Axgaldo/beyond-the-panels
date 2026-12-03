/**
 * Shared domain types used by both the web client and the Cloudflare Worker.
 * Keep this folder free of DOM and Cloudflare-specific APIs.
 */

export const TRANSLATION_LANGUAGES = ['en', 'es', 'pt', 'fr', 'de', 'it', 'ja'] as const
export type TranslationLanguage = (typeof TRANSLATION_LANGUAGES)[number]

export const LANGUAGE_NAMES: Record<TranslationLanguage, string> = {
  en: 'English',
  es: 'Español',
  pt: 'Português',
  fr: 'Français',
  de: 'Deutsch',
  it: 'Italiano',
  ja: '日本語',
}

export const UI_LANGUAGES = ['es'] as const
export type UiLanguage = (typeof UI_LANGUAGES)[number]

/**
 * How much context the Watcher may use.
 * - `page-only`: only what is visible in the submitted pages.
 * - `confirmed-context`: page + facts the user explicitly confirmed in this session.
 * - `extended`: also allows confident identification of characters/series, still
 *   without revealing anything beyond the confirmed reading position.
 */
export const REVEAL_LEVELS = ['page-only', 'confirmed-context', 'extended'] as const
export type RevealLevel = (typeof REVEAL_LEVELS)[number]

/** `background` marks answers built from general comics knowledge, with no page in sight. */
export type KnowledgeBasis = 'observed' | 'identified' | 'unconfirmed' | 'background'

export interface GlossaryEntry {
  /** Original term as printed in the comic. */
  source: string
  /** Agreed translation used consistently across pages. */
  target: string
  kind: 'character' | 'place' | 'term'
}

export interface EstablishedFact {
  id: string
  text: string
  basis: 'observed' | 'identified'
  /** Facts only enter the server context after the user accepted them. */
  confirmedByUser: boolean
  createdAt: number
}

export interface ReadingSession {
  id: string
  title: string
  createdAt: number
  updatedAt: number
  /**
   * Progress is NEVER inferred. `at` is only set by an explicit user action
   * (confirming an issue/page or creating a session with a confirmed position).
   */
  confirmed: {
    series?: string
    issue?: string
    page?: number
    throughNote?: string
    at?: number
  }
  revealLevel: RevealLevel
  charactersMet: string[]
  glossary: GlossaryEntry[]
  facts: EstablishedFact[]
  pageCount: number
}

export type BubbleKind = 'speech' | 'thought' | 'caption' | 'sound' | 'sign'

export interface BubbleTranslation {
  order: number
  kind: BubbleKind
  speaker?: string
  original: string
  translation: string
}

export interface TranslationResult {
  sourceLanguage: string
  targetLanguage: TranslationLanguage
  readingDirection: 'ltr' | 'rtl'
  bubbles: BubbleTranslation[]
  terminology: GlossaryEntry[]
  characters: string[]
  confidence: 'high' | 'medium' | 'low'
  notes?: string
}

export interface WatcherIdentification {
  claim: string
  confidence: 'high' | 'medium' | 'low'
}

export interface WatcherAnswer {
  answer: string
  observations: string[]
  identifications: WatcherIdentification[]
  basis: KnowledgeBasis
  spoilerRisk: 'none' | 'possible' | 'high'
  followUp?: string
  suggestedQuestions?: string[]
}

export type GateDecision = 'answer' | 'clarify' | 'refuse'
export type GateReason =
  | 'ok'
  | 'needs-image'
  | 'needs-progress-confirmation'
  | 'future-spoiler'
  | 'ambiguous-context'
  | 'empty-question'
  | 'open-mode'

export interface SpoilerGate {
  decision: GateDecision
  reason: GateReason
  /** Stable code the UI can map to localized copy. */
  code?: string
  requiredAction?: 'confirm-progress' | 'provide-image' | 'rephrase'
}

/**
 * Autofill suggestion for a new library entry (§20.1). Every field is
 * optional; the UI shows it as an editable suggestion with the source cited.
 * `confidence: 'none'` means "not found reliably" — never invent in silence.
 */
export interface ComicSuggestion {
  title?: string
  year?: number
  publisher?: string
  series?: string
  characters?: string[]
  format?: 'single' | 'trade' | 'omnibus' | 'manga'
  originalSeries?: string
  confidence: 'high' | 'medium' | 'low' | 'none'
  source: string
}

export interface UsageEstimate {
  model: string
  promptTokens: number
  completionTokens: number
  neurons: number
  pricingVersion: string
  estimated: boolean
}

export interface StoredUsage {
  /** UTC day, `YYYY-MM-DD`. */
  day: string
  neurons: number
  requests: number
  promptTokens: number
  completionTokens: number
}

export const APP_LIMITS = {
  maxQuestionChars: 1200,
  maxImageBytes: 2_500_000,
  maxGlossaryEntries: 60,
  maxCharacters: 30,
  maxFacts: 24,
  maxRecentTurns: 6,
  maxTurnChars: 2000,
} as const
