import { describe, expect, it } from 'vitest'
import { syncErrorKey } from '../src/cloud/syncErrors'

describe('account sync error mapping', () => {
  it('points at the Firebase rules when access is denied', () => {
    expect(syncErrorKey('permission-denied')).toBe('account.syncRules')
    expect(syncErrorKey('storage/unauthorized')).toBe('errors.syncFailed')
  })

  it('asks to sign in again when the session expired', () => {
    expect(syncErrorKey('unauthenticated')).toBe('account.syncSession')
    expect(syncErrorKey('auth/requires-recent-login')).toBe('account.syncSession')
  })

  it('treats network failures as retryable', () => {
    expect(syncErrorKey('unavailable')).toBe('account.syncOffline')
    expect(syncErrorKey('deadline-exceeded')).toBe('account.syncOffline')
    expect(syncErrorKey('network-request-failed')).toBe('account.syncOffline')
  })

  it('recognises an exhausted free quota', () => {
    expect(syncErrorKey('resource-exhausted')).toBe('account.syncQuota')
  })

  it('falls back to the generic failure', () => {
    expect(syncErrorKey('')).toBe('errors.syncFailed')
    expect(syncErrorKey(null)).toBe('errors.syncFailed')
    expect(syncErrorKey('internal')).toBe('errors.syncFailed')
  })
})
