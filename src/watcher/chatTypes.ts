import type { SpoilerGate, TranslationResult, WatcherAnswer } from '@shared/types'

export interface ChatMessage {
  id: string
  role: 'user' | 'watcher'
  text: string
  createdAt: number
  /** Reference to the page image stored in IndexedDB, never the blob itself. */
  imageId?: string
  translation?: TranslationResult
  answer?: WatcherAnswer
  gate?: SpoilerGate
  neurons?: number
  error?: boolean
  /** Stable error code when the backend could not answer (e.g. no_backend). */
  errorCode?: string
}
