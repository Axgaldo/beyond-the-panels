import { getComicCover, listComics, putComic, putComicCover } from './comics'
import type { ComicEntry } from './types'
import { getFirebase } from '@/firebase/client'
import { signedInUser } from '@/store/auth'

/**
 * Cloud mirror for the comic library (§20.4 Phase B). Local IndexedDB stays
 * the source of truth the UI reads; a signed-in account gets a Firestore
 * copy (users/{uid}/library/{comicId}) plus the cover blob in Storage
 * (users/{uid}/comics/{comicId}). syncLibrary() merges both ways with
 * newest-updatedAt-wins per id, so devices converge without a rewrite.
 */

async function requireUid(): Promise<string> {
  const user = signedInUser()
  if (!user) throw new Error('Not signed in.')
  return user.uid
}

/**
 * JSON round-trip before writing: drops `undefined` optional fields and turns
 * class instances into plain maps. Firestore rejects both, and one bad comic
 * used to abort the whole library sync.
 */
function toFirestoreComic(entry: ComicEntry): ComicEntry {
  return JSON.parse(JSON.stringify(entry)) as ComicEntry
}

export async function pushComicToCloud(entry: ComicEntry): Promise<void> {
  const uid = await requireUid()
  const { db, storage } = await getFirebase()
  const { doc, setDoc } = await import('firebase/firestore')
  await setDoc(doc(db, 'users', uid, 'library', entry.id), toFirestoreComic(entry))
  const blob = await getComicCover(entry.id)
  if (blob) {
    try {
      const { ref, uploadBytes } = await import('firebase/storage')
      await uploadBytes(ref(storage, `users/${uid}/comics/${entry.id}`), blob, {
        contentType: blob.type || 'image/jpeg',
      })
    } catch {
      // The cover is best effort; the entry itself is already in Firestore.
    }
  }
}

export async function deleteComicFromCloud(id: string): Promise<void> {
  const uid = await requireUid()
  const { db, storage } = await getFirebase()
  const { doc, deleteDoc } = await import('firebase/firestore')
  await deleteDoc(doc(db, 'users', uid, 'library', id))
  try {
    const { ref, deleteObject } = await import('firebase/storage')
    await deleteObject(ref(storage, `users/${uid}/comics/${id}`))
  } catch {
    // No cover in Storage is not worth failing the delete over.
  }
}

/**
 * Two-way merge of local and cloud libraries. Returns how many entries came
 * down (pulled) and went up (pushed) so the UI can report it honestly.
 */
export async function syncLibrary(): Promise<{ pulled: number; pushed: number }> {
  const uid = await requireUid()
  const { db, storage } = await getFirebase()
  const { collection, getDocs, doc, setDoc } = await import('firebase/firestore')
  const { ref, getBytes, uploadBytes } = await import('firebase/storage')

  const local = await listComics()
  const localById = new Map(local.map((entry) => [entry.id, entry]))

  const cloudById = new Map<string, ComicEntry>()
  const snapshot = await getDocs(collection(db, 'users', uid, 'library'))
  for (const record of snapshot.docs) {
    const entry = record.data() as ComicEntry
    if (entry && typeof entry.id === 'string' && typeof entry.title === 'string') {
      cloudById.set(entry.id, entry)
    }
  }

  let pulled = 0
  for (const [id, cloudEntry] of cloudById) {
    const localEntry = localById.get(id)
    if (localEntry && (localEntry.updatedAt ?? 0) >= (cloudEntry.updatedAt ?? 0)) continue
    await putComic(cloudEntry)
    pulled++
    try {
      const bytes = await getBytes(ref(storage, `users/${uid}/comics/${id}`))
      if (bytes && bytes.byteLength > 0) {
        await putComicCover(id, new Blob([bytes], { type: 'image/jpeg' }), 'image/jpeg')
      }
    } catch {
      // The cover is optional; the entry still syncs.
    }
  }

  let pushed = 0
  for (const localEntry of local) {
    const cloudEntry = cloudById.get(localEntry.id)
    if (cloudEntry && (cloudEntry.updatedAt ?? 0) >= (localEntry.updatedAt ?? 0)) continue
    await setDoc(doc(db, 'users', uid, 'library', localEntry.id), toFirestoreComic(localEntry))
    pushed++
    const blob = await getComicCover(localEntry.id)
    if (blob) {
      try {
        await uploadBytes(ref(storage, `users/${uid}/comics/${localEntry.id}`), blob, {
          contentType: blob.type || 'image/jpeg',
        })
      } catch {
        // The cover is optional: retry on a later sync, never block metadata.
      }
    }
  }

  return { pulled, pushed }
}
