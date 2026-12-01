import { APP_LIMITS } from '../../shared/types'
import { HttpError } from './http'

const DATA_URL_RE = /^data:(image\/(?:jpeg|jpg|png|webp));base64,([A-Za-z0-9+/=\s]+)$/

export interface ValidatedImage {
  dataUrl: string
  bytes: number
  mime: string
}

/**
 * Only inline compressed images are accepted; remote URLs would let a caller
 * make the Worker fetch arbitrary resources.
 */
export function validateImage(input: unknown): ValidatedImage {
  if (typeof input !== 'string' || input.length < 64) {
    throw new HttpError(400, 'invalid_image', 'A base64 data URL image is required.')
  }
  const match = DATA_URL_RE.exec(input.trim())
  if (!match) {
    throw new HttpError(415, 'unsupported_image', 'Images must be JPEG, PNG or WebP data URLs.')
  }
  const base64 = match[2].replace(/\s/g, '')
  const bytes = Math.floor((base64.length * 3) / 4) - (base64.endsWith('==') ? 2 : base64.endsWith('=') ? 1 : 0)
  if (bytes > APP_LIMITS.maxImageBytes) {
    throw new HttpError(413, 'image_too_large', 'Please send an image under 2.5 MB.')
  }
  if (bytes < 1024) {
    throw new HttpError(400, 'image_too_small', 'The image appears to be empty or corrupt.')
  }

  const mime = match[1] === 'image/jpg' ? 'image/jpeg' : match[1]
  let head: Uint8Array
  try {
    head = Uint8Array.from(atob(base64.slice(0, 24)), (char) => char.charCodeAt(0))
  } catch {
    throw new HttpError(400, 'invalid_image', 'The image data could not be decoded.')
  }
  if (!hasMatchingSignature(mime, head)) {
    throw new HttpError(415, 'unsupported_image', 'The file signature does not match its image type.')
  }

  return { dataUrl: input.trim(), bytes, mime }
}

function hasMatchingSignature(mime: string, head: Uint8Array): boolean {
  if (mime === 'image/jpeg') {
    return head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff
  }
  if (mime === 'image/png') {
    return head[0] === 0x89 && head[1] === 0x50 && head[2] === 0x4e && head[3] === 0x47
  }
  if (mime === 'image/webp') {
    const riff = String.fromCharCode(head[0] ?? 0, head[1] ?? 0, head[2] ?? 0, head[3] ?? 0)
    const webp = String.fromCharCode(head[8] ?? 0, head[9] ?? 0, head[10] ?? 0, head[11] ?? 0)
    return riff === 'RIFF' && webp === 'WEBP'
  }
  return false
}
