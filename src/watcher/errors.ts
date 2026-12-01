import type { MessageKey } from '@/i18n'
import { WatcherApiError } from './api'

const CODE_MAP: Record<string, MessageKey> = {
  no_backend: 'errors.noBackend',
  offline: 'errors.offline',
  network: 'errors.network',
  timeout: 'errors.timeout',
  rate_limited: 'errors.rateLimited',
  daily_limit: 'errors.dailyLimit',
  image_too_large: 'errors.imageTooLarge',
  unsupported_image: 'errors.unsupportedImage',
  model_license_required: 'errors.modelLicense',
  invalid_ai_output: 'errors.invalidOutput',
  ai_quota: 'errors.quota',
  origin_not_allowed: 'errors.origin',
  invalid_json: 'errors.invalidJson',
  empty_ai_response: 'errors.invalidOutput',
}

export function watcherErrorKey(error: unknown): MessageKey {
  if (error instanceof WatcherApiError) {
    if (error.code === 'http_429') return 'errors.rateLimited'
    return CODE_MAP[error.code] ?? 'errors.generic'
  }
  if (error instanceof Error) {
    if (error.message === 'unsupported-image') return 'errors.unsupportedImage'
    if (error.message === 'image-read-failed') return 'errors.imageRead'
    if (error.message === 'image-encode-failed') return 'errors.imageRead'
    if (error.message === 'image-decode-failed') return 'errors.unsupportedImage'
  }
  return 'errors.generic'
}

export function watcherErrorCode(error: unknown): string | undefined {
  return error instanceof WatcherApiError ? error.code : undefined
}
