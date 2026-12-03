import { API_ROUTES, type ComicSuggestResponseBody } from '@shared/api'
import type { ComicSuggestion } from '@shared/types'
import { getBackendUrl } from '@/watcher/api'
import { normalizeIsbn } from './types'

/**
 * Comic-metadata autofill (§20.1/§20.4 Phase A): two independent sources merged
 * into one editable suggestion.
 *
 * 1. The Watcher Worker — model knowledge, especially of Spanish editions
 *    (Panini/Planeta) and the original series they collect.
 * 2. Google Books — structured data keyed by ISBN, no API key at this volume.
 *
 * Autofill is an accelerator, never a guarantee: any failure resolves to
 * `{ confidence: 'none', source: '' }` so the form stays manual and usable.
 */

/** Google Books is queried directly from the browser; no key is needed. */
const GOOGLE_BOOKS_URL = 'https://www.googleapis.com/books/v1/volumes'
const REQUEST_TIMEOUT_MS = 12_000

const CONFIDENCE_VALUES = ['high', 'medium', 'low', 'none'] as const

const CONFIDENCE_RANK: Record<ComicSuggestion['confidence'], number> = {
  none: 0,
  low: 1,
  medium: 2,
  high: 3,
}

export interface ComicAutofillInput {
  title?: string
  authors?: string[]
  year?: number
  isbn?: string
}

export async function autofillComic(input: ComicAutofillInput): Promise<ComicSuggestion> {
  const title = (input.title ?? '').trim().slice(0, 200)
  const authors = (input.authors ?? [])
    .map((author) => author.trim())
    .filter(Boolean)
    .slice(0, 5)
  const year =
    typeof input.year === 'number' && Number.isFinite(input.year)
      ? Math.round(input.year)
      : undefined
  const isbn = normalizeIsbn(input.isbn ?? '')
  const base = getBackendUrl()

  // Both sources run in parallel; each one is allowed to fail on its own.
  const [modelSuggestion, bookSuggestion] = await Promise.all([
    title && base
      ? fetchModelSuggestion(base, { title, authors, year, isbn: isbn || undefined })
      : Promise.resolve(null),
    isbn ? fetchGoogleBooks(isbn) : Promise.resolve(null),
  ])

  return mergeSuggestions(modelSuggestion, bookSuggestion)
}

interface ModelRequest {
  title: string
  authors: string[]
  year?: number
  isbn?: string
}

async function fetchModelSuggestion(
  base: string,
  input: ModelRequest,
): Promise<ComicSuggestion | null> {
  const body = await fetchJson<ComicSuggestResponseBody>(`${base}${API_ROUTES.comicSuggest}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      title: input.title,
      authors: input.authors,
      year: input.year,
      isbn: input.isbn,
    }),
  })
  return coerceSuggestion(body?.suggestion)
}

interface GoogleBooksResponse {
  items?: Array<{
    volumeInfo?: {
      title?: string
      authors?: string[]
      publisher?: string
      publishedDate?: string
    }
  }>
}

async function fetchGoogleBooks(isbn: string): Promise<ComicSuggestion | null> {
  const url = `${GOOGLE_BOOKS_URL}?q=isbn:${encodeURIComponent(isbn)}&maxResults=1`
  const data = await fetchJson<GoogleBooksResponse>(url)
  const info = data?.items?.[0]?.volumeInfo
  if (!info) return null

  const title = cleanText(info.title, 200)
  const publisher = cleanText(info.publisher, 200)
  const yearMatch = typeof info.publishedDate === 'string' ? /^(\d{4})/.exec(info.publishedDate) : null
  const yearValue = yearMatch ? Number(yearMatch[1]) : Number.NaN
  const year =
    Number.isFinite(yearValue) && yearValue >= 1900 && yearValue <= 2100
      ? yearValue
      : undefined

  if (!title && !publisher && year === undefined) return null

  const suggestion: ComicSuggestion = { confidence: 'medium', source: 'Google Books' }
  if (title) suggestion.title = title
  if (publisher) suggestion.publisher = publisher
  if (year !== undefined) suggestion.year = year
  return suggestion
}

/**
 * Google Books describes the physical edition, so it wins for title, publisher
 * and year. The model wins for the context fields the Watcher actually needs
 * (series, characters, format, original series).
 */
function mergeSuggestions(
  model: ComicSuggestion | null,
  books: ComicSuggestion | null,
): ComicSuggestion {
  const modelData = model && hasData(model) ? model : null
  const bookData = books && hasData(books) ? books : null
  if (!modelData && !bookData) return { confidence: 'none', source: '' }

  const sources = uniqueSources([bookData?.source, modelData?.source])

  const merged: ComicSuggestion = {
    confidence: 'none',
    source: sources.join(' · '),
  }

  const title = bookData?.title ?? modelData?.title
  const year = bookData?.year ?? modelData?.year
  const publisher = bookData?.publisher ?? modelData?.publisher
  if (title) merged.title = title
  if (year !== undefined) merged.year = year
  if (publisher) merged.publisher = publisher

  if (modelData?.series) merged.series = modelData.series
  if (modelData?.characters?.length) merged.characters = modelData.characters.slice(0, 8)
  if (modelData?.format) merged.format = modelData.format
  if (modelData?.originalSeries) merged.originalSeries = modelData.originalSeries

  merged.confidence =
    modelData && bookData
      ? 'high'
      : strongestConfidence(modelData?.confidence, bookData?.confidence)
  // "none" means "nothing found"; data always outranks it.
  if (merged.confidence === 'none') merged.confidence = 'low'

  return merged
}

function strongestConfidence(
  a: ComicSuggestion['confidence'] | undefined,
  b: ComicSuggestion['confidence'] | undefined,
): ComicSuggestion['confidence'] {
  const left = a ?? 'none'
  const right = b ?? 'none'
  return CONFIDENCE_RANK[left] >= CONFIDENCE_RANK[right] ? left : right
}

function hasData(suggestion: ComicSuggestion): boolean {
  return Boolean(
    suggestion.title ||
      suggestion.year ||
      suggestion.publisher ||
      suggestion.series ||
      suggestion.originalSeries ||
      suggestion.format ||
      suggestion.characters?.length,
  )
}

function uniqueSources(sources: Array<string | undefined>): string[] {
  const seen = new Set<string>()
  const unique: string[] = []
  for (const source of sources) {
    const clean = cleanText(source, 120)
    if (!clean || seen.has(clean)) continue
    seen.add(clean)
    unique.push(clean)
  }
  return unique
}

/**
 * The Worker validates its own output, but an older or misconfigured backend
 * must not break the form: unknown shapes are dropped field by field.
 */
function coerceSuggestion(raw: unknown): ComicSuggestion | null {
  if (!raw || typeof raw !== 'object') return null
  const value = raw as Partial<ComicSuggestion>

  const suggestion: ComicSuggestion = {
    confidence: CONFIDENCE_VALUES.includes(value.confidence as ComicSuggestion['confidence'])
      ? (value.confidence as ComicSuggestion['confidence'])
      : 'low',
    source: cleanText(value.source, 120) ?? 'el Vigilante',
  }

  const title = cleanText(value.title, 200)
  const publisher = cleanText(value.publisher, 200)
  const series = cleanText(value.series, 200)
  const originalSeries = cleanText(value.originalSeries, 200)
  const year =
    typeof value.year === 'number' && value.year >= 1900 && value.year <= 2100
      ? Math.round(value.year)
      : undefined
  const characters = Array.isArray(value.characters)
    ? value.characters
        .filter((name): name is string => typeof name === 'string')
        .map((name) => cleanText(name, 60))
        .filter((name): name is string => Boolean(name))
        .slice(0, 8)
    : []
  const format =
    value.format === 'single' ||
    value.format === 'trade' ||
    value.format === 'omnibus' ||
    value.format === 'manga'
      ? value.format
      : undefined

  if (title) suggestion.title = title
  if (year !== undefined) suggestion.year = year
  if (publisher) suggestion.publisher = publisher
  if (series) suggestion.series = series
  if (characters.length > 0) suggestion.characters = characters
  if (format) suggestion.format = format
  if (originalSeries) suggestion.originalSeries = originalSeries

  return suggestion
}

function cleanText(value: unknown, maxChars: number): string | undefined {
  if (typeof value !== 'string') return undefined
  const clean = value.trim().slice(0, maxChars)
  return clean.length > 0 ? clean : undefined
}

async function fetchJson<T>(url: string, init?: RequestInit): Promise<T | null> {
  const controller = new AbortController()
  const timeout = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS)
  try {
    const response = await fetch(url, { ...init, signal: controller.signal })
    if (!response.ok) return null
    return (await response.json()) as T
  } catch {
    return null
  } finally {
    clearTimeout(timeout)
  }
}
