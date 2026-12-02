import type {
  ApiErrorBody,
  AskRequestBody,
  AskResponseBody,
  HealthResponseBody,
  TranslateRequestBody,
  TranslateResponseBody,
} from '@shared/api'
import { API_ROUTES } from '@shared/api'
import { usePrefsStore } from '@/store/prefs'

export class WatcherApiError extends Error {
  code: string
  status: number
  retryAfter?: number

  constructor(code: string, message: string, status = 0, retryAfter?: number) {
    super(message)
    this.name = 'WatcherApiError'
    this.code = code
    this.status = status
    this.retryAfter = retryAfter
  }
}

const REQUEST_TIMEOUT_MS = 100_000

export function getBackendUrl(): string {
  const configured = usePrefsStore.getState().backendUrl
  const fromEnv = (import.meta.env.VITE_WATCHER_API_URL as string | undefined) ?? ''
  return (configured || fromEnv).trim().replace(/\/+$/, '')
}

function apiUrl(path: string): string {
  const base = getBackendUrl()
  if (!base) {
    throw new WatcherApiError(
      'no_backend',
      'No Watcher backend configured. Deploy the Cloudflare Worker or set its URL in Settings.',
    )
  }
  return `${base}${path}`
}

async function requestJson<T>(path: string, init: RequestInit): Promise<T> {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    throw new WatcherApiError('offline', 'You are offline.')
  }

  const controller = new AbortController()
  const timeout = window.setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS)

  try {
    const response = await fetch(apiUrl(path), {
      ...init,
      signal: controller.signal,
      headers: {
        'content-type': 'application/json',
        ...(init.headers ?? {}),
      },
    })

    const text = await response.text()
    let body: unknown = null
    try {
      body = text ? JSON.parse(text) : null
    } catch {
      throw new WatcherApiError('invalid_json', 'The backend returned an unreadable response.', response.status)
    }

    if (!response.ok) {
      const error = (body ?? {}) as Partial<ApiErrorBody>
      throw new WatcherApiError(
        error.code ?? `http_${response.status}`,
        error.message ?? 'The Watcher could not complete the request.',
        response.status,
        Number(response.headers.get('retry-after') ?? '') || undefined,
      )
    }

    return body as T
  } catch (error) {
    if (error instanceof WatcherApiError) throw error
    if (error instanceof DOMException && error.name === 'AbortError') {
      throw new WatcherApiError('timeout', 'The request took too long.')
    }
    throw new WatcherApiError('network', 'The Watcher could not be reached.')
  } finally {
    window.clearTimeout(timeout)
  }
}

export async function translatePage(
  body: TranslateRequestBody,
): Promise<TranslateResponseBody> {
  return requestJson<TranslateResponseBody>(API_ROUTES.translate, {
    method: 'POST',
    body: JSON.stringify(body),
  })
}

export async function askWatcher(body: AskRequestBody): Promise<AskResponseBody> {
  return requestJson<AskResponseBody>(API_ROUTES.ask, {
    method: 'POST',
    body: JSON.stringify(body),
  })
}

export async function checkHealth(): Promise<HealthResponseBody> {
  return requestJson<HealthResponseBody>(API_ROUTES.health, { method: 'GET' })
}

/**
 * Fire-and-forget warm-up. Workers AI pays a cold-start cost on the first
 * inference; sending a tiny request when the Watcher mounts moves that cost off
 * the reader's first real question. Failures are ignored on purpose.
 */
export function warmUpWatcher(): void {
  if (typeof fetch === 'undefined') return
  const base = getBackendUrl()
  if (!base) return
  void fetch(`${base}${API_ROUTES.warmup}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: '{}',
    keepalive: true,
  }).catch(() => undefined)
}
