/**
 * Minimal HTTP helpers for the Watcher Worker.
 * No frameworks: fewer layers, fewer surprises, smaller cold starts.
 */

export interface Env {
  AI: Ai
  VISION_MODEL?: string
  TEXT_MODEL?: string
  ALLOWED_ORIGINS?: string
  ALLOW_GITHUB_PAGES?: string
  MAX_REQUESTS_PER_DAY_PER_IP?: string
}

export const SECURITY_HEADERS: Record<string, string> = {
  'x-content-type-options': 'nosniff',
  'x-frame-options': 'DENY',
  'referrer-policy': 'no-referrer',
  'cache-control': 'no-store',
}

export function jsonResponse(body: unknown, init: ResponseInit = {}): Response {
  const headers = new Headers(init.headers)
  headers.set('content-type', 'application/json; charset=utf-8')
  for (const [key, value] of Object.entries(SECURITY_HEADERS)) headers.set(key, value)
  return new Response(JSON.stringify(body), { ...init, headers })
}

export function apiError(status: number, code: string, message: string, headers?: HeadersInit): Response {
  return jsonResponse({ ok: false, code, message }, { status, headers })
}

export function getClientIp(request: Request): string {
  return (
    request.headers.get('cf-connecting-ip') ??
    request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ??
    'unknown'
  )
}

function parseOrigins(value: string | undefined): string[] {
  return (value ?? '')
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean)
}

/**
 * The API is public but not open to arbitrary sites. GitHub Pages origins are
 * optionally allowed so the default deployment works without extra config;
 * set ALLOW_GITHUB_PAGES=false and list exact origins for a tighter setup.
 */
export function resolveCors(request: Request, env: Env): Record<string, string> | null {
  const origin = request.headers.get('origin')
  if (!origin) return {}

  const allowed = parseOrigins(env.ALLOWED_ORIGINS)
  let ok = allowed.includes(origin)

  if (!ok && env.ALLOW_GITHUB_PAGES !== 'false') {
    try {
      const url = new URL(origin)
      ok = url.protocol === 'https:' && url.hostname.endsWith('.github.io')
    } catch {
      ok = false
    }
  }

  if (!ok) return null

  return {
    'access-control-allow-origin': origin,
    'access-control-allow-methods': 'GET,POST,OPTIONS',
    'access-control-allow-headers': 'content-type',
    'access-control-max-age': '86400',
    vary: 'Origin',
  }
}

export function withCors(response: Response, cors: Record<string, string>): Response {
  const headers = new Headers(response.headers)
  for (const [key, value] of Object.entries(cors)) headers.set(key, value)
  return new Response(response.body, { status: response.status, statusText: response.statusText, headers })
}

const buckets = new Map<string, { count: number; resetAt: number }>()

/** Best-effort limiter per isolate. Documented as an abuse mitigation, not a quota. */
export function checkRateLimit(key: string, limit: number, windowMs: number): { allowed: boolean; retryAfter: number } {
  const now = Date.now()
  const bucket = buckets.get(key)

  if (!bucket || bucket.resetAt <= now) {
    buckets.set(key, { count: 1, resetAt: now + windowMs })
    if (buckets.size > 5000) {
      for (const [k, value] of buckets) {
        if (value.resetAt <= now) buckets.delete(k)
      }
    }
    return { allowed: true, retryAfter: 0 }
  }

  if (bucket.count >= limit) {
    return { allowed: false, retryAfter: Math.max(1, Math.ceil((bucket.resetAt - now) / 1000)) }
  }

  bucket.count += 1
  return { allowed: true, retryAfter: 0 }
}

export async function readJsonBody(request: Request, maxBytes = 4_000_000): Promise<unknown> {
  const contentType = request.headers.get('content-type') ?? ''
  if (!contentType.includes('application/json')) {
    throw new HttpError(415, 'unsupported_media_type', 'Expected application/json.')
  }
  const declared = Number(request.headers.get('content-length') ?? '0')
  if (declared > maxBytes) {
    throw new HttpError(413, 'payload_too_large', 'The request body is too large.')
  }
  const text = await request.text()
  if (text.length > maxBytes) {
    throw new HttpError(413, 'payload_too_large', 'The request body is too large.')
  }
  try {
    return JSON.parse(text) as unknown
  } catch {
    throw new HttpError(400, 'invalid_json', 'The request body is not valid JSON.')
  }
}

export class HttpError extends Error {
  status: number
  code: string

  constructor(status: number, code: string, message: string) {
    super(message)
    this.status = status
    this.code = code
  }
}

export function toErrorResponse(error: unknown): Response {
  if (error instanceof HttpError) {
    return apiError(error.status, error.code, error.message)
  }
  console.error('Unhandled worker error', error)
  return apiError(500, 'internal_error', 'The Watcher hit an unexpected anomaly. Please try again.')
}
