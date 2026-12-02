import { getDb, type ConversationPageRecord, type ConversationRecord } from '@/lib/db'
import type { ChatMessage } from './chatTypes'
import { enqueueWrite } from './writeQueue'

export type { ConversationPageRecord }

export interface ConversationSummary {
  id: string
  title: string
  updatedAt: number
  messageCount: number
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
    } catch {
      // The chat stays usable in memory.
    }
  })
}

/** Resolves once every write queued for this conversation has settled. */
export function drainConversationWrites(id: string): Promise<void> {
  return enqueueWrite(id, async () => {})
}

/** Merge pages/digests/sentImages without touching messages or title. */
export function updateConversation(
  id: string,
  patch: {
    pages?: ConversationPageRecord[]
    digests?: Record<string, string>
    sentImages?: string[]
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
      })
    } catch {
      // Ignore: the attachment still works for this session.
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
