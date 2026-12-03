import { getDb } from '@/lib/db'
import type { ComicEntry } from './types'
import { enqueueWrite } from '@/watcher/writeQueue'

/**
 * Local-first CRUD for the comic library (§20.4 Phase A). Every write is
 * queued per comic id — the same discipline that fixed the conversation races
 * (§18.3 J) — so an edit, a cover upload and a delete can never drop each
 * other's changes. The shapes here are the ones Firestore will use in Phase B,
 * so the later sync is an import, not a rewrite.
 */

export async function listComics(): Promise<ComicEntry[]> {
  const db = getDb()
  if (!db) return []
  try {
    return await db.comics.orderBy('updatedAt').reverse().toArray()
  } catch {
    return []
  }
}

export async function getComic(id: string): Promise<ComicEntry | null> {
  const db = getDb()
  if (!db) return null
  try {
    return (await db.comics.get(id)) ?? null
  } catch {
    return null
  }
}

export function putComic(entry: ComicEntry): Promise<void> {
  return enqueueWrite(`comic:${entry.id}`, async () => {
    const db = getDb()
    if (!db) return
    try {
      await db.comics.put(entry)
    } catch {
      // The catalog stays usable in memory.
    }
  })
}

export function deleteComic(id: string): Promise<void> {
  return enqueueWrite(`comic:${id}`, async () => {
    const db = getDb()
    if (!db) return
    try {
      await db.comics.delete(id)
      await db.comicCovers.delete(id)
    } catch {
      // Ignore.
    }
  })
}

export function putComicCover(id: string, blob: Blob, mime: string): Promise<void> {
  return enqueueWrite(`comic:${id}`, async () => {
    const db = getDb()
    if (!db) return
    try {
      await db.comicCovers.put({ comicId: id, blob, mime, createdAt: Date.now() })
    } catch {
      // Ignore: the entry still saves without a cover.
    }
  })
}

export async function getComicCover(id: string): Promise<Blob | null> {
  const db = getDb()
  if (!db) return null
  try {
    const record = await db.comicCovers.get(id)
    return record?.blob ?? null
  } catch {
    return null
  }
}
