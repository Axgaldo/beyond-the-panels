import {
  getDb,
  type ConversationPageRecord,
  type ConversationRecord,
  type PageImageRecord,
} from '@/lib/db'
import { getFirebase } from '@/firebase/client'
import { signedInUser } from '@/store/auth'
import type { ChatMessage } from './chatTypes'
import { deleteConversation, putConversationRecord } from './conversations'
import {
  readConversationTombstones,
  toCloudMessage,
  toConversationMeta,
  type CloudConversationMeta,
} from './conversationMirror'

/**
 * Two-way sync for Watcher conversations (§20.3 item 5). Local IndexedDB
 * stays the source of truth the UI reads; a signed-in account gets a mirror:
 *
 *   users/{uid}/conversations/{id}                 parent meta (no messages)
 *   users/{uid}/conversations/{id}/messages/{msg}  one ChatMessage per doc
 *   users/{uid}/pages/{imageId}                    page photo in Storage
 *   users/{uid}/tombstones/conversations           deleted ids (anti-resurrection)
 *
 * Messages live in a sub-collection because a long chat would eventually cross
 * Firestore's 1 MB document limit. Parent and messages are merged separately:
 * newest `updatedAt` wins for the meta, messages are unioned by id, so two
 * devices can chat on both and converge without losing a message.
 *
 * Tombstones are what makes deletion stick: without them, a device that was
 * offline when the chat was deleted would "helpfully" push it back on the next
 * sync. They are written by mirrorConversationDelete, read here first, and the
 * ids they name are excluded from pull *and* push.
 *
 * Style follows src/library/cloud.ts: Firebase is loaded lazily, a missing
 * account or build config is an error only for the explicit sync action, and
 * every per-item failure is swallowed so one bad chat cannot abort the rest.
 */

export interface ConversationSyncResult {
  pulled: number
  pushed: number
  messagesPulled: number
  messagesPushed: number
  imagesPulled: number
  imagesPushed: number
  removedLocal: number
}

function emptyResult(): ConversationSyncResult {
  return {
    pulled: 0,
    pushed: 0,
    messagesPulled: 0,
    messagesPushed: 0,
    imagesPulled: 0,
    imagesPushed: 0,
    removedLocal: 0,
  }
}

async function requireUid(): Promise<string> {
  const user = signedInUser()
  if (!user) throw new Error('Not signed in.')
  return user.uid
}

/* ------------------------------ coercion -------------------------------- */

function asString(value: unknown): string | null {
  return typeof value === 'string' && value.length > 0 ? value : null
}

function asNumber(value: unknown): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : 0
}

function coercePages(value: unknown): ConversationPageRecord[] {
  if (!Array.isArray(value)) return []
  const pages: ConversationPageRecord[] = []
  for (const page of value) {
    if (!page || typeof page !== 'object') continue
    const record = page as Record<string, unknown>
    const imageId = asString(record.imageId)
    if (!imageId) continue
    pages.push({ imageId, createdAt: asNumber(record.createdAt) })
  }
  return pages
}

function coerceDigests(value: unknown): Record<string, string> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return {}
  const digests: Record<string, string> = {}
  for (const [key, entry] of Object.entries(value as Record<string, unknown>)) {
    if (typeof entry === 'string') digests[key] = entry
  }
  return digests
}

function coerceSentImages(value: unknown): string[] {
  if (!Array.isArray(value)) return []
  return value.filter((entry): entry is string => typeof entry === 'string' && entry.length > 0)
}

/** A cloud document we did not write is ignored rather than trusted. */
function coerceMeta(data: unknown): CloudConversationMeta | null {
  if (!data || typeof data !== 'object') return null
  const record = data as Record<string, unknown>
  const id = asString(record.id)
  const title = typeof record.title === 'string' ? record.title : null
  if (!id || title === null) return null
  const meta: CloudConversationMeta = {
    id,
    title,
    createdAt: asNumber(record.createdAt),
    updatedAt: asNumber(record.updatedAt),
    // Always materialised, so an empty array/map in the cloud clears the
    // local value instead of being mistaken for a missing field.
    pages: coercePages(record.pages),
    digests: coerceDigests(record.digests),
    sentImages: coerceSentImages(record.sentImages),
  }
  const comicId = asString(record.comicId)
  if (comicId) meta.comicId = comicId
  return meta
}

function coerceMessage(data: unknown): ChatMessage | null {
  if (!data || typeof data !== 'object') return null
  const record = data as Record<string, unknown>
  const id = asString(record.id)
  if (!id) return null
  const role = record.role === 'watcher' ? 'watcher' : record.role === 'user' ? 'user' : null
  if (!role) return null
  return {
    ...(record as unknown as ChatMessage),
    id,
    role,
    text: typeof record.text === 'string' ? record.text : '',
    createdAt: asNumber(record.createdAt),
  }
}

/**
 * Merge both message lists by id: local order is preserved and messages that
 * only exist in the cloud are slotted in where their timestamp belongs, so a
 * thread that was continued on two devices still reads in order. Ids are
 * minted per message, so a colliding id is the same message and the local
 * copy wins.
 */
function mergeMessages(
  local: readonly ChatMessage[],
  cloud: readonly ChatMessage[],
): { messages: ChatMessage[]; added: number } {
  const seen = new Set(local.map((message) => message.id))
  const additions = cloud
    .filter((message) => !seen.has(message.id))
    .sort((left, right) => left.createdAt - right.createdAt)
  const messages = [...local]
  for (const message of additions) {
    let index = messages.length
    while (index > 0 && messages[index - 1].createdAt > message.createdAt) index -= 1
    messages.splice(index, 0, message)
  }
  return { messages, added: additions.length }
}

/* -------------------------------- sync ----------------------------------- */

export async function syncConversations(): Promise<ConversationSyncResult> {
  const uid = await requireUid()
  // A missing Firebase config or an unreachable first read rejects: the
  // Settings action reports errors.syncFailed instead of a silent zero.
  const { db: firestore, storage } = await getFirebase()
  const local = getDb()
  const result = emptyResult()
  if (!local) return result

  const { collection, doc, getDocs, setDoc } = await import('firebase/firestore')
  const { getBytes, getMetadata, ref, uploadBytes } = await import('firebase/storage')

  // 1) Tombstones: a chat deleted on another device must not survive here, and
  //    must never be pushed back up from this one.
  const tombstones = await readConversationTombstones(uid)
  const tombstoned = new Set(Object.keys(tombstones))
  for (const id of tombstoned) {
    try {
      if (!(await local.conversations.get(id))) continue
      // Queued like every other delete, so a save still in flight cannot
      // resurrect the record behind it.
      await deleteConversation(id)
      result.removedLocal += 1
    } catch {
      // Leave it; the next sync will try again.
    }
  }

  // 2) Pull.
  const cloudMetas = new Map<string, CloudConversationMeta>()
  const cloudMessageIds = new Map<string, Set<string>>()
  const snapshot = await getDocs(collection(firestore, 'users', uid, 'conversations'))
  for (const entry of snapshot.docs) {
    if (tombstoned.has(entry.id)) continue
    const meta = coerceMeta(entry.data())
    if (!meta || tombstoned.has(meta.id)) continue
    cloudMetas.set(meta.id, meta)
  }

  const checkedImages = new Set<string>()

  for (const meta of cloudMetas.values()) {
    const id = meta.id
    const localRecord = await local.conversations.get(id).catch(() => undefined)

    const cloudMessages: ChatMessage[] = []
    try {
      const messages = await getDocs(
        collection(firestore, 'users', uid, 'conversations', id, 'messages'),
      )
      for (const message of messages.docs) {
        const coerced = coerceMessage(message.data())
        if (coerced) cloudMessages.push(coerced)
      }
    } catch {
      // The meta still pulls; messages arrive on a later sync.
    }
    cloudMessageIds.set(id, new Set(cloudMessages.map((message) => message.id)))

    const localMessages = localRecord?.messages ?? []
    const merged = mergeMessages(localMessages, cloudMessages)
    const cloudUpdated = meta.updatedAt ?? 0
    const localUpdated = localRecord?.updatedAt ?? 0
    const cloudNewer = !localRecord || cloudUpdated >= localUpdated
    const shouldPull = !localRecord || cloudUpdated > localUpdated || merged.added > 0

    let pagesToEnsure: ConversationPageRecord[] = localRecord?.pages ?? meta.pages ?? []

    if (shouldPull) {
      const record: ConversationRecord = {
        id,
        // Meta fields follow the newer side wholesale (so a detached page or
        // an unlinked comic actually clears); messages are always the union.
        title: cloudNewer ? meta.title : localRecord?.title ?? meta.title ?? '',
        messages: merged.messages,
        createdAt: localRecord?.createdAt ?? (meta.createdAt || Date.now()),
        updatedAt: Math.max(localUpdated, cloudUpdated),
        pages: cloudNewer ? meta.pages ?? [] : localRecord?.pages ?? [],
        digests: cloudNewer ? meta.digests ?? {} : localRecord?.digests ?? {},
        sentImages: cloudNewer ? meta.sentImages ?? [] : localRecord?.sentImages ?? [],
        comicId: cloudNewer ? meta.comicId : localRecord?.comicId,
      }
      await putConversationRecord(record)
      result.pulled += 1
      result.messagesPulled += merged.added
      pagesToEnsure = record.pages ?? []
    }

    // Page photos are fetched independently of the meta verdict so a failed
    // download heals on a later sync instead of leaving the chat text-only.
    for (const page of pagesToEnsure) {
      const imageId = page.imageId
      if (!imageId || checkedImages.has(imageId)) continue
      checkedImages.add(imageId)
      try {
        const existingImage = await local.images.get(imageId)
        if (existingImage) continue
        const bytes = await getBytes(ref(storage, `users/${uid}/pages/${imageId}`))
        if (!bytes || bytes.byteLength === 0) continue
        const imageRecord: PageImageRecord = {
          id: imageId,
          blob: new Blob([bytes], { type: 'image/jpeg' }),
          // Dimensions are not used on the restore path; the model reads the
          // blob and the page card only needs a thumbnail.
          width: 0,
          height: 0,
          bytes: bytes.byteLength,
          createdAt: Date.now(),
        }
        await local.images.put(imageRecord)
        result.imagesPulled += 1
      } catch {
        // Best effort: the conversation is still readable without the photo.
      }
    }
  }

  // 3) Push local changes. Same newest-updatedAt-wins rule as the library.
  let localRecords: ConversationRecord[] = []
  try {
    localRecords = await local.conversations.toArray()
  } catch {
    localRecords = []
  }

  for (const record of localRecords) {
    if (tombstoned.has(record.id)) continue
    const cloudMeta = cloudMetas.get(record.id)
    const localUpdated = record.updatedAt ?? 0
    if (cloudMeta && localUpdated <= (cloudMeta.updatedAt ?? 0)) continue

    try {
      // Messages first, parent meta last: if a message write fails, the meta
      // keeps its old updatedAt so the next sync retries the whole push
      // instead of advertising a chat whose messages never landed.
      const known = cloudMessageIds.get(record.id) ?? new Set<string>()
      for (const message of record.messages ?? []) {
        await setDoc(
          doc(firestore, 'users', uid, 'conversations', record.id, 'messages', message.id),
          toCloudMessage(message),
        )
        if (!known.has(message.id)) result.messagesPushed += 1
      }

      await setDoc(
        doc(firestore, 'users', uid, 'conversations', record.id),
        toConversationMeta(record),
      )
      result.pushed += 1

      // The photo travels with the page ids the meta just advertised.
      for (const page of record.pages ?? []) {
        const imageId = page.imageId
        if (!imageId) continue
        try {
          const stored = await local.images.get(imageId)
          if (!stored?.blob) continue
          const imageRef = ref(storage, `users/${uid}/pages/${imageId}`)
          try {
            await getMetadata(imageRef)
            continue
          } catch {
            // Not in Storage yet (404) — upload below.
          }
          await uploadBytes(imageRef, stored.blob, {
            contentType: stored.blob.type || 'image/jpeg',
          })
          result.imagesPushed += 1
        } catch {
          // Best effort per page.
        }
      }
    } catch {
      // This conversation failed; the loop continues with the next one.
    }
  }

  return result
}
