import { syncLibrary } from '@/library/cloud'
import { syncConversations } from '@/watcher/conversationCloud'
import { syncPresets } from '@/audio/presetCloud'
import { signedInUser } from '@/store/auth'
import { syncErrorKey, type SyncErrorKey } from './syncErrors'

/**
 * One entry point for the account sync: library, conversations and presets,
 * in that order. Each domain is isolated so a failure in one (e.g. the
 * Firestore rules for conversations not published yet) no longer hides the
 * work the other domains did — the old Settings action aborted on the first
 * throw and always showed the same generic error.
 */

export type SyncDomain = 'library' | 'conversations' | 'presets'

export interface SyncAllResult {
  ok: boolean
  pulled: number
  pushed: number
  failedDomains: SyncDomain[]
  /** Raw Firebase code of the first failure, for diagnostics. */
  errorCode: string | null
  /** Spanish message key the UI should show, null when everything worked. */
  errorKey: SyncErrorKey | null
}

function emptyResult(): SyncAllResult {
  return {
    ok: true,
    pulled: 0,
    pushed: 0,
    failedDomains: [],
    errorCode: null,
    errorKey: null,
  }
}

function codeOf(error: unknown): string {
  const code = (error as { code?: unknown } | null)?.code
  return typeof code === 'string' ? code : ''
}

let running: Promise<SyncAllResult> | null = null

/** Deduplicates concurrent calls: the automatic and manual sync share one run. */
export function syncAll(): Promise<SyncAllResult> {
  if (running) return running
  running = run().finally(() => {
    running = null
  })
  return running
}

async function run(): Promise<SyncAllResult> {
  if (!signedInUser()) {
    return {
      ...emptyResult(),
      ok: false,
      errorCode: 'unauthenticated',
      errorKey: 'account.syncSession',
    }
  }

  const result = emptyResult()

  const attempt = async (domain: SyncDomain, action: () => Promise<void>): Promise<void> => {
    try {
      await action()
    } catch (error) {
      result.failedDomains.push(domain)
      if (!result.errorCode) result.errorCode = codeOf(error) || 'unknown'
    }
  }

  await attempt('library', async () => {
    const library = await syncLibrary()
    result.pulled += library.pulled
    result.pushed += library.pushed
  })

  await attempt('conversations', async () => {
    const conversations = await syncConversations()
    result.pulled += conversations.pulled
    result.pushed += conversations.pushed
  })

  await attempt('presets', async () => {
    const presets = await syncPresets()
    if (presets.pulled) result.pulled += 1
    if (presets.pushed) result.pushed += 1
  })

  result.ok = result.failedDomains.length === 0
  result.errorKey = result.ok ? null : syncErrorKey(result.errorCode)
  return result
}
