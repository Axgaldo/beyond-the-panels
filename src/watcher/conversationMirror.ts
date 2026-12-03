import { getDb, type ConversationPageRecord, type ConversationRecord } from '@/lib/db'
import { getFirebase } from '@/firebase/client'
import { signedInUser } from '@/store/auth'
import type { ChatMessage } from './chatTypes'

/**
 * Fire-and-forget cloud mirror for conversations (§20.3 item 5, second half).
 *
 * The local IndexedDB stays the source of truth the UI reads; this file only
 * copies writes up to the signed-in account. Every export is safe to call with
 * `void`: it no-ops when nobody is signed in and swallows its own failures, so
 * a flaky network can never break a chat, a rename or a delete. The
 * conversation write queue in conversations.ts calls these *inside* its queued
 * task, which keeps the cloud copy in the same order as the local writes.
 *
 * Full two-way merging (pulling another device's chats) lives in
 * conversationCloud.ts; this module is only the push side plus the wire shape
 * both modules share.
 */

export interface CloudConversationMeta {
  id: string
  title: string
  createdAt: number
  updatedAt: number
  comicId?: string
  pages?: ConversationPageRecord[]
  digests?: Record<string, string>
  sentImages?: string[]
}

/**
 * Firestore rejects `undefined` field values unless the client opts into
 * `ignoreUndefinedProperties`. Stripping them through a JSON round-trip also
 * turns nested class instances (TranslationResult, WatcherAnswer) into plain
 * maps, which is exactly what Firestore stores and reads back.
 */
function plain<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T
}

/**
 * Parent-document shape. Arrays and maps are always written, even empty: an
 * omitted `pages` could not be told apart from "the reader removed the last
 * page", so detaching a page would never reach the other devices. Only
 * `comicId` is optional — its absence means "not linked".
 */
export function toConversationMeta(record: ConversationRecord): CloudConversationMeta {
  const meta: CloudConversationMeta = {
    id: record.id,
    title: record.title,
    createdAt: record.createdAt,
    updatedAt: record.updatedAt,
    pages: record.pages ?? [],
    digests: record.digests ?? {},
    sentImages: record.sentImages ?? [],
  }
  if (record.comicId) meta.comicId = record.comicId
  return meta
}

/** Message sub-document shape: the ChatMessage itself, minus undefined keys. */
export function toCloudMessage(message: ChatMessage): Record<string, unknown> {
  return plain(message) as unknown as Record<string, unknown>
}

async function mirror(run: (uid: string) => Promise<void>): Promise<void> {
  const user = signedInUser()
  if (!user) return
  try {
    await run(user.uid)
  } catch {
    // Best effort: the chat is already saved locally.
  }
}

function conversationDocPath(uid: string, id: string): [string, string, string, string] {
  return ['users', uid, 'conversations', id]
}

/** Re-read the local record and copy the parent meta document up. */
export function mirrorConversationMeta(id: string): Promise<void> {
  return mirror(async (uid) => {
    const local = getDb()
    if (!local) return
    const record = await local.conversations.get(id)
    if (!record) return
    const { db } = await getFirebase()
    const { doc, setDoc } = await import('firebase/firestore')
    await setDoc(doc(db, ...conversationDocPath(uid, id)), toConversationMeta(record))
  })
}

/** Copy one message sub-document up, then refresh the parent meta. */
export function mirrorConversationMessage(id: string, message: ChatMessage): Promise<void> {
  return mirror(async (uid) => {
    const { db } = await getFirebase()
    const { doc, setDoc } = await import('firebase/firestore')
    await setDoc(
      doc(db, ...conversationDocPath(uid, id), 'messages', message.id),
      toCloudMessage(message),
    )
    // Parent updatedAt/title follow the append; mirrorConversationMeta has its
    // own guard and never throws, so awaiting it here is safe.
    await mirrorConversationMeta(id)
  })
}

/** Read the map of deleted conversation ids (empty when never written). */
export async function readConversationTombstones(uid: string): Promise<Record<string, number>> {
  const { db } = await getFirebase()
  const { doc, getDoc } = await import('firebase/firestore')
  const snapshot = await getDoc(doc(db, 'users', uid, 'tombstones', 'conversations'))
  if (!snapshot.exists()) return {}
  const data = snapshot.data()
  const deleted = data?.deleted
  if (!deleted || typeof deleted !== 'object' || Array.isArray(deleted)) return {}
  const map: Record<string, number> = {}
  for (const [id, value] of Object.entries(deleted as Record<string, unknown>)) {
    if (typeof value === 'number' && Number.isFinite(value)) map[id] = value
  }
  return map
}

async function writeConversationTombstone(uid: string, id: string): Promise<void> {
  const { db } = await getFirebase()
  const { doc, setDoc } = await import('firebase/firestore')
  const tombstone = doc(db, 'users', uid, 'tombstones', 'conversations')
  const existing = await readConversationTombstones(uid)
  // Read-modify-write on the whole map: acceptable for the rare delete, and a
  // lost concurrent tombstone only matters if the same chat is deleted twice.
  await setDoc(tombstone, { deleted: { ...existing, [id]: Date.now() } }, { merge: true })
}

/**
 * Remove a conversation from the cloud after it was deleted locally, then drop
 * page images no surviving cloud conversation references, and finally record a
 * tombstone so a device that still has the chat cannot push it back.
 */
export function mirrorConversationDelete(id: string, pageIds: string[]): Promise<void> {
  return mirror(async (uid) => {
    const { db, storage } = await getFirebase()
    const { collection, deleteDoc, doc, getDocs } = await import('firebase/firestore')
    const { deleteObject, getMetadata, ref } = await import('firebase/storage')

    // 1) Which page images do the remaining cloud conversations still need?
    const remaining = await getDocs(collection(db, 'users', uid, 'conversations'))
    const referenced = new Set<string>()
    for (const entry of remaining.docs) {
      if (entry.id === id) continue
      const pages = entry.data()?.pages
      if (!Array.isArray(pages)) continue
      for (const page of pages) {
        const imageId = (page as { imageId?: unknown })?.imageId
        if (typeof imageId === 'string' && imageId) referenced.add(imageId)
      }
    }

    // 2) Message sub-documents first, then the parent: no pull can observe a
    //    conversation whose messages were already gone.
    const messages = await getDocs(
      collection(db, 'users', uid, 'conversations', id, 'messages'),
    )
    for (const message of messages.docs) {
      await deleteDoc(doc(db, 'users', uid, 'conversations', id, 'messages', message.id))
    }
    await deleteDoc(doc(db, 'users', uid, 'conversations', id))

    // 3) Storage is a best-effort sweep; a missing object is not an error.
    for (const imageId of pageIds) {
      if (referenced.has(imageId)) continue
      const imageRef = ref(storage, `users/${uid}/pages/${imageId}`)
      try {
        await getMetadata(imageRef)
      } catch {
        continue
      }
      try {
        await deleteObject(imageRef)
      } catch {
        // Already gone or transiently unavailable.
      }
    }

    // 4) Tombstone last: only after the delete is known to have happened.
    await writeConversationTombstone(uid, id)
  })
}
