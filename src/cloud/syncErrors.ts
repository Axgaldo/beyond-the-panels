/**
 * Maps a Firebase error code to the Spanish message the account panel shows.
 * Kept free of Firebase imports so it can be unit-tested in Node.
 */
export type SyncErrorKey =
  | 'account.syncRules'
  | 'account.syncSession'
  | 'account.syncOffline'
  | 'account.syncQuota'
  | 'errors.syncFailed'

export function syncErrorKey(code: string | null | undefined): SyncErrorKey {
  const value = (code ?? '').toLowerCase()
  if (value.includes('permission-denied')) return 'account.syncRules'
  if (value.includes('unauthenticated') || value.startsWith('auth/')) return 'account.syncSession'
  if (
    value.includes('unavailable') ||
    value.includes('deadline-exceeded') ||
    value.includes('network-request-failed') ||
    value.includes('cancelled')
  ) {
    return 'account.syncOffline'
  }
  if (value.includes('resource-exhausted') || value.includes('quota')) return 'account.syncQuota'
  return 'errors.syncFailed'
}
