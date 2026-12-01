import type { TranslationResult, TranslationLanguage, UsageEstimate } from '@shared/types'
import { getDb, type TranslationRecord } from '@/lib/db'
import { hashString } from './image'

/**
 * Translation cache — deliberately narrow.
 * Only deterministic Quick Translate output is cached, keyed by the image hash
 * and target language. Ask conversations are never cached. The glossary
 * snapshot is stored for reference but is not part of the key: the same page in
 * the same language should be reused after its own terminology was merged into
 * the session. The user can erase these records from Settings.
 */

function cacheId(imageId: string, language: TranslationLanguage): string {
  return `${imageId}:${language}`
}

export async function getCachedTranslation(
  imageId: string,
  language: TranslationLanguage,
): Promise<{ result: TranslationResult; usage: UsageEstimate; createdAt: number } | undefined> {
  const db = getDb()
  if (!db) return undefined
  try {
    const record = await db.translations.get(cacheId(imageId, language))
    if (!record) return undefined
    return { result: record.result, usage: record.usage, createdAt: record.createdAt }
  } catch {
    return undefined
  }
}

export async function putCachedTranslation(input: {
  imageId: string
  language: TranslationLanguage
  glossaryKey: string
  result: TranslationResult
  usage: UsageEstimate
}): Promise<void> {
  const db = getDb()
  if (!db) return
  const record: TranslationRecord = {
    id: cacheId(input.imageId, input.language),
    imageId: input.imageId,
    targetLanguage: input.language,
    glossaryKey: hashString(input.glossaryKey),
    result: input.result,
    usage: input.usage,
    createdAt: Date.now(),
  }
  try {
    await db.translations.put(record)
  } catch {
    // A failed cache write is harmless.
  }
}

export async function countTranslations(): Promise<number> {
  const db = getDb()
  if (!db) return 0
  try {
    return await db.translations.count()
  } catch {
    return 0
  }
}

export async function clearTranslations(): Promise<void> {
  const db = getDb()
  if (!db) return
  try {
    await db.translations.clear()
  } catch {
    // Ignore storage failures.
  }
}

export async function deleteTranslationsForImage(imageId: string): Promise<void> {
  const db = getDb()
  if (!db) return
  try {
    await db.translations.where('imageId').equals(imageId).delete()
  } catch {
    // Ignore.
  }
}
