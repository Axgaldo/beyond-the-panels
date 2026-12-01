import { getDb } from '@/lib/db'
import type { ChatMessage } from './chatTypes'

export async function loadChat(sessionId: string): Promise<ChatMessage[]> {
  const db = getDb()
  if (!db) return []
  try {
    const record = await db.chats.get(`chat-${sessionId}`)
    if (!record || !Array.isArray(record.messages)) return []
    return record.messages.filter(
      (message): message is ChatMessage =>
        Boolean(message) && typeof message.id === 'string' && (message.role === 'user' || message.role === 'watcher'),
    )
  } catch {
    return []
  }
}

export async function saveChat(sessionId: string, messages: ChatMessage[]): Promise<void> {
  const db = getDb()
  if (!db) return
  try {
    await db.chats.put({
      id: `chat-${sessionId}`,
      sessionId,
      messages,
      updatedAt: Date.now(),
    })
  } catch {
    // Chat remains usable in memory.
  }
}

export async function clearChat(sessionId: string): Promise<void> {
  const db = getDb()
  if (!db) return
  try {
    await db.chats.delete(`chat-${sessionId}`)
  } catch {
    // Ignore.
  }
}

export async function clearAllChats(): Promise<void> {
  const db = getDb()
  if (!db) return
  try {
    await db.chats.clear()
  } catch {
    // Ignore.
  }
}
