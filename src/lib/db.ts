import Dexie, { type EntityTable } from 'dexie'
import type { TranslationResult, UsageEstimate } from '@shared/types'
import type { ChatMessage } from '@/watcher/chatTypes'
import type { ComicEntry } from '@/library/types'

export interface PageImageRecord {
  id: string
  blob: Blob
  width: number
  height: number
  bytes: number
  createdAt: number
}

export interface TranslationRecord {
  id: string
  imageId: string
  targetLanguage: string
  /** Hash of the glossary used, so a changed glossary invalidates the cache. */
  glossaryKey: string
  result: TranslationResult
  usage: UsageEstimate
  createdAt: number
}

export interface AudioAssetRecord {
  trackId: string
  blob: Blob
  name: string
  type: string
  size: number
  updatedAt: number
}

export interface LocalAudioTrackRecord {
  id: string
  blob: Blob
  name: string
  type: string
  size: number
  createdAt: number
  updatedAt: number
}

export interface ChatRecord {
  id: string
  sessionId: string
  messages: ChatMessage[]
  updatedAt: number
}

export interface ConversationPageRecord {
  imageId: string
  createdAt: number
}

export interface ConversationRecord {
  id: string
  title: string
  messages: ChatMessage[]
  createdAt: number
  updatedAt: number
  /** Pages attached to this conversation; blobs live in the images table. */
  pages?: ConversationPageRecord[]
  /** Page digest by image id, so the image is never re-sent just for context. */
  digests?: Record<string, string>
  /** Image ids whose photo the model has already seen in this conversation. */
  sentImages?: string[]
  /** Library entry this conversation is about, when comic-linked. */
  comicId?: string
}

export interface ComicCoverRecord {
  comicId: string
  blob: Blob
  mime: string
  createdAt: number
}

class BeyondDatabase extends Dexie {
  images!: EntityTable<PageImageRecord, 'id'>
  translations!: EntityTable<TranslationRecord, 'id'>
  audioAssets!: EntityTable<AudioAssetRecord, 'trackId'>
  localAudioTracks!: EntityTable<LocalAudioTrackRecord, 'id'>
  chats!: EntityTable<ChatRecord, 'id'>
  conversations!: EntityTable<ConversationRecord, 'id'>
  comics!: EntityTable<ComicEntry, 'id'>
  comicCovers!: EntityTable<ComicCoverRecord, 'comicId'>

  constructor() {
    super('beyond-the-panels')
    this.version(1).stores({
      images: 'id, createdAt',
      translations: 'id, imageId, targetLanguage, createdAt',
      audioAssets: 'trackId, updatedAt',
      chats: 'id, sessionId, updatedAt',
    })
    this.version(2).stores({
      images: 'id, createdAt',
      translations: 'id, imageId, targetLanguage, createdAt',
      audioAssets: 'trackId, updatedAt',
      chats: 'id, sessionId, updatedAt',
      conversations: 'id, updatedAt',
    })
    this.version(3).stores({
      images: 'id, createdAt',
      translations: 'id, imageId, targetLanguage, createdAt',
      audioAssets: 'trackId, updatedAt',
      localAudioTracks: 'id, updatedAt',
      chats: 'id, sessionId, updatedAt',
      conversations: 'id, updatedAt',
    })
    this.version(4).stores({
      images: 'id, createdAt',
      translations: 'id, imageId, targetLanguage, createdAt',
      audioAssets: 'trackId, updatedAt',
      localAudioTracks: 'id, updatedAt',
      chats: 'id, sessionId, updatedAt',
      conversations: 'id, updatedAt',
      comics: 'id, updatedAt, series, format',
      comicCovers: 'comicId',
    })
  }
}

let database: BeyondDatabase | null = null
let databaseUnavailable = false

export function getDb(): BeyondDatabase | null {
  if (databaseUnavailable) return null
  if (!database) {
    try {
      database = new BeyondDatabase()
    } catch {
      databaseUnavailable = true
      return null
    }
  }
  return database
}

export function isStorageAvailable(): boolean {
  try {
    return typeof indexedDB !== 'undefined' && !databaseUnavailable
  } catch {
    return false
  }
}

export async function clearAllLocalData(): Promise<void> {
  const db = getDb()
  if (!db) return
  await Promise.all([
    db.images.clear(),
    db.translations.clear(),
    db.audioAssets.clear(),
    db.localAudioTracks.clear(),
    db.chats.clear(),
    db.conversations.clear(),
  ])
}
