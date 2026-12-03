import { getDb, type ConversationPageRecord, type ConversationRecord } from '@/lib/db'
import type { ChatMessage } from './chatTypes'
import {
  mirrorConversationDelete,
  mirrorConversationMessage,
  mirrorConversationMeta,
} from './conversationMirror'
import { enqueueWrite } from './writeQueue'

export type { ConversationPageRecord }

export interface ConversationSummary {
  id: string
  title: string
  updatedAt: number
  messageCount: number
  /** Library entry this conversation is linked to, when comic-linked. */
  comicId?: string
}

export interface ConversationData extends ConversationSummary {
  messages: ChatMessage[]
  pages: ConversationPageRecord[]
  digests: Record<string, string>
  /** Image ids whose photo the model has already seen in this conversation. */
  sentImages: string[]
}

function conversationId(): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) {
    return `conversation-${crypto.randomUUID()}`
  }
  return `conversation-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
}

/** First user message, collapsed and trimmed: enough to recognise a chat. */
export function titleFromMessages(messages: readonly ChatMessage[]): string {
  const first = messages.find((message) => message.role === 'user' && message.text.trim())
  if (!first) return ''
  return first.text.replace(/\s+/g, ' ').trim().slice(0, 48)
}

function summarize(record: ConversationRecord): ConversationSummary {
  return {
    id: record.id,
    title: record.title,
    updatedAt: record.updatedAt,
    messageCount: record.messages.length,
    comicId: record.comicId,
  }
}

export async function listConversations(): Promise<ConversationSummary[]> {
  const db = getDb()
  if (!db) return []
  try {
    const records = await db.conversations.orderBy('updatedAt').reverse().toArray()
    return records
      .filter((record) => record.messages.length > 0 || (record.pages?.length ?? 0) > 0)
      .map(summarize)
  } catch {
    return []
  }
}

export async function loadConversation(id: string): Promise<ConversationData | null> {
  const db = getDb()
  if (!db) return null
  try {
    const record = await db.conversations.get(id)
    if (!record) return null
    return {
      ...summarize(record),
      messages: record.messages,
      pages: record.pages ?? [],
      digests: record.digests ?? {},
      sentImages: record.sentImages ?? [],
    }
  } catch {
    return null
  }
}

export function saveConversation(id: string, messages: ChatMessage[]): Promise<void> {
  // Serialised per conversation: two overlapping read-modify-write puts would
  // otherwise drop each other's fields (the later put wins with the stale
  // record it read).
  return enqueueWrite(id, async () => {
    const db = getDb()
    if (!db || messages.length === 0) return
    try {
      const existing = await db.conversations.get(id)
      const now = Date.now()
      const title = existing?.title || titleFromMessages(messages)
      await db.conversations.put({
        ...(existing ?? {}),
        id,
        title,
        messages,
        createdAt: existing?.createdAt ?? now,
        updatedAt: now,
      })
      // Cloud mirror runs inside the queue: it follows the local write and
      // never blocks the caller (best effort, no-op when signed out).
      void mirrorConversationMeta(id)
    } catch {
      // The chat stays usable in memory.
    }
  })
}

/**
 * Append one message to the stored conversation. The record is read inside
 * the write queue, so a message saved while the reader is on another chat —
 * or two messages saved in the same tick — can never overwrite each other.
 */
export function appendMessageToConversation(id: string, message: ChatMessage): Promise<void> {
  return enqueueWrite(id, async () => {
    const db = getDb()
    if (!db) return
    try {
      const existing = await db.conversations.get(id)
      const messages = [...(existing?.messages ?? []), message]
      const now = Date.now()
      await db.conversations.put({
        ...(existing ?? {}),
        id,
        title: existing?.title || titleFromMessages(messages),
        messages,
        createdAt: existing?.createdAt ?? now,
        updatedAt: now,
      })
      void mirrorConversationMessage(id, message)
    } catch {
      // The chat stays usable in memory.
    }
  })
}

/** Resolves once every write queued for this conversation has settled. */
export function drainConversationWrites(id: string): Promise<void> {
  return enqueueWrite(id, async () => {})
}

/** "14:32" today, otherwise "3 dic" — the chat list row format. */
export function formatConversationDate(timestamp: number): string {
  const date = new Date(timestamp)
  const now = new Date()
  if (date.toDateString() === now.toDateString()) {
    // The app is Spanish-only: force the 24-hour es format instead of the
    // browser's default, which may render "1:30 PM".
    return date.toLocaleTimeString('es', { hour: '2-digit', minute: '2-digit' })
  }
  return date.toLocaleDateString('es', { day: 'numeric', month: 'short' })
}

/** Rename a conversation without touching its messages or its list order. */
export function renameConversation(id: string, title: string): Promise<void> {
  const clean = title.trim().slice(0, 64)
  if (!clean) return Promise.resolve()
  return enqueueWrite(id, async () => {
    const db = getDb()
    if (!db) return
    try {
      const existing = await db.conversations.get(id)
      if (!existing) return
      await db.conversations.put({ ...existing, title: clean })
      void mirrorConversationMeta(id)
    } catch {
      // Ignore: the rename is cosmetic.
    }
  })
}

/**
 * Delete a conversation and, as a follow-up, any page image it attached that
 * no other conversation uses, together with its cached translations. Before
 * this, deleted chats left their blobs in IndexedDB until "Clear images".
 */
export async function deleteConversationWithCleanup(id: string): Promise<void> {
  const db = getDb()
  if (!db) return
  let pageIds: string[] = []
  await enqueueWrite(id, async () => {
    try {
      const record = await db.conversations.get(id)
      pageIds = (record?.pages ?? []).map((page) => page.imageId)
      await db.conversations.delete(id)
      void mirrorConversationDelete(id, pageIds)
    } catch {
      // Ignore: the list refresh still drops it from the UI.
    }
  })
  if (pageIds.length === 0) return
  try {
    const remaining = await db.conversations.toArray()
    const referenced = new Set<string>()
    for (const record of remaining) {
      for (const page of record.pages ?? []) referenced.add(page.imageId)
    }
    const orphaned = pageIds.filter((imageId) => !referenced.has(imageId))
    for (const imageId of orphaned) {
      await db.images.delete(imageId)
      await db.translations.where('imageId').equals(imageId).delete()
    }
  } catch {
    // Best effort: blobs may remain until "Clear images" in Settings.
  }
}

/** Merge pages/digests/sentImages/comic link without touching messages or title. */
export function updateConversation(
  id: string,
  patch: {
    pages?: ConversationPageRecord[]
    digests?: Record<string, string>
    sentImages?: string[]
    /** `null` removes the link; omitting the field keeps the current one. */
    comicId?: string | null
  },
): Promise<void> {
  return enqueueWrite(id, async () => {
    const db = getDb()
    if (!db) return
    try {
      const existing = await db.conversations.get(id)
      const now = Date.now()
      await db.conversations.put({
        id,
        title: existing?.title ?? '',
        messages: existing?.messages ?? [],
        createdAt: existing?.createdAt ?? now,
        updatedAt: now,
        pages: patch.pages ?? existing?.pages ?? [],
        digests: patch.digests ?? existing?.digests ?? {},
        sentImages: patch.sentImages ?? existing?.sentImages ?? [],
        comicId: patch.comicId === null ? undefined : patch.comicId ?? existing?.comicId,
      })
      void mirrorConversationMeta(id)
    } catch {
      // Ignore: the attachment still works for this session.
    }
  })
}

/**
 * Replace a conversation record wholesale. Only the two-way cloud sync
 * (conversationCloud.ts) uses this: it already merged both sides, so the
 * record must not get a fresh updatedAt (that would echo the pull straight
 * back up). Queued per id like every other write, and messages are unioned
 * against whatever landed in the meantime so a chat sent during the sync is
 * not lost.
 */
export function putConversationRecord(record: ConversationRecord): Promise<void> {
  return enqueueWrite(record.id, async () => {
    const db = getDb()
    if (!db) return
    try {
      const existing = await db.conversations.get(record.id)
      let messages = record.messages
      let updatedAt = record.updatedAt
      if (existing) {
        const seen = new Set(existing.messages.map((message) => message.id))
        const extra = record.messages.filter((message) => !seen.has(message.id))
        messages = [...existing.messages]
        // Slot the incoming messages where their timestamp belongs: the local
        // thread keeps its order and a message from another device lands in
        // its place instead of at the bottom.
        for (const message of extra) {
          let index = messages.length
          while (index > 0 && messages[index - 1].createdAt > message.createdAt) index -= 1
          messages.splice(index, 0, message)
        }
        updatedAt = Math.max(record.updatedAt, existing.updatedAt)
      }
      await db.conversations.put({ ...record, messages, updatedAt })
    } catch {
      // The chat stays usable in memory.
    }
  })
}

export function deleteConversation(id: string): Promise<void> {
  // Queued with the saves: a delete that runs while a save is still in
  // flight would let the save resurrect the record right after the delete.
  return enqueueWrite(id, async () => {
    const db = getDb()
    if (!db) return
    try {
      await db.conversations.delete(id)
    } catch {
      // Ignore.
    }
  })
}

export function createConversationId(): string {
  return conversationId()
}

/**
 * Most recent conversation, or one built from the legacy per-session chat the
 * first time the new table is used. Returns null when there is nothing yet.
 */
export async function ensureConversation(): Promise<ConversationData | null> {
  const db = getDb()
  if (!db) return null
  try {
    const recent = await listConversations()
    if (recent.length > 0) {
      return loadConversation(recent[0].id)
    }

    const legacy = (await db.chats.orderBy('updatedAt').reverse().toArray()).find(
      (record) => Array.isArray(record.messages) && record.messages.length > 0,
    )
    if (!legacy) return null

    const id = conversationId()
    const now = Date.now()
    const record: ConversationRecord = {
      id,
      title: titleFromMessages(legacy.messages),
      messages: legacy.messages,
      createdAt: legacy.updatedAt || now,
      updatedAt: legacy.updatedAt || now,
      pages: [],
      digests: {},
    }
    await db.conversations.put(record)
    return { ...summarize(record), messages: record.messages, pages: [], digests: {}, sentImages: record.sentImages ?? [] }
  } catch {
    return null
  }
}
