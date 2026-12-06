import { create } from 'zustand'
import { syncAll, type SyncAllResult } from '@/cloud/syncAll'
import { signedInUser } from './auth'

export type SyncStatus = 'idle' | 'syncing' | 'ok' | 'partial' | 'error'

interface SyncState {
  status: SyncStatus
  lastSyncAt: number | null
  lastResult: SyncAllResult | null
  /** `auto` is throttled and silent; `manual` always runs and reports. */
  run: (reason?: 'auto' | 'manual') => Promise<SyncAllResult | null>
  reset: () => void
}

/** Returning to the app is cheap to notice but not free to sync: wait 5 min. */
const AUTO_SYNC_INTERVAL_MS = 5 * 60 * 1000
let lastAutoAt = 0

export const useSyncStore = create<SyncState>()((set, get) => ({
  status: 'idle',
  lastSyncAt: null,
  lastResult: null,

  reset: () => {
    lastAutoAt = 0
    set({ status: 'idle', lastSyncAt: null, lastResult: null })
  },

  run: async (reason = 'manual') => {
    if (!signedInUser()) return null
    if (reason === 'auto') {
      if (get().status === 'syncing') return get().lastResult
      if (Date.now() - lastAutoAt < AUTO_SYNC_INTERVAL_MS) return get().lastResult
      lastAutoAt = Date.now()
    }

    set({ status: 'syncing' })
    const result = await syncAll()
    set({
      status: result.ok ? 'ok' : result.failedDomains.length >= 3 ? 'error' : 'partial',
      lastSyncAt: Date.now(),
      lastResult: result,
    })
    return result
  },
}))
