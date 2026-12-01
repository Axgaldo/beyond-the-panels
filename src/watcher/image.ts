import { getDb } from '@/lib/db'

/**
 * Client-side image pipeline. Comic lettering must remain readable, so the
 * default is a 1700px long edge at high JPEG quality, progressively reduced
 * only if the payload would exceed the Worker's 2.5 MB image limit.
 */

const MAX_EDGE = 1700
const MIN_EDGE = 1100
const TARGET_BYTES = 2_150_000
const QUALITIES = [0.88, 0.8, 0.72, 0.64]

export interface PreparedImage {
  id: string
  blob: Blob
  width: number
  height: number
  bytes: number
  dataUrl: string
}

interface DecodedImage {
  source: CanvasImageSource
  width: number
  height: number
  close: () => void
}

async function decode(file: File): Promise<DecodedImage> {
  if ('createImageBitmap' in window) {
    const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' })
    return {
      source: bitmap,
      width: bitmap.width,
      height: bitmap.height,
      close: () => bitmap.close(),
    }
  }

  const url = URL.createObjectURL(file)
  try {
    const image = await new Promise<HTMLImageElement>((resolve, reject) => {
      const element = new Image()
      element.onload = () => resolve(element)
      element.onerror = () => reject(new Error('image-decode-failed'))
      element.src = url
    })
    return {
      source: image,
      width: image.naturalWidth,
      height: image.naturalHeight,
      close: () => URL.revokeObjectURL(url),
    }
  } catch (error) {
    URL.revokeObjectURL(url)
    throw error
  }
}

function canvasToBlob(canvas: HTMLCanvasElement, type: string, quality: number): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error('image-encode-failed'))),
      type,
      quality,
    )
  })
}

function draw(source: CanvasImageSource, width: number, height: number): HTMLCanvasElement {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const context = canvas.getContext('2d')
  if (!context) throw new Error('canvas-unavailable')
  // White base avoids black backgrounds when a transparent PNG becomes JPEG.
  context.fillStyle = '#ffffff'
  context.fillRect(0, 0, width, height)
  context.imageSmoothingEnabled = true
  context.imageSmoothingQuality = 'high'
  context.drawImage(source, 0, 0, width, height)
  return canvas
}

export async function prepareImage(file: File): Promise<PreparedImage> {
  if (!file.type.startsWith('image/')) throw new Error('unsupported-image')

  const decoded = await decode(file)
  try {
    let scale = Math.min(1, MAX_EDGE / Math.max(decoded.width, decoded.height))
    let blob: Blob | null = null
    let width = 0
    let height = 0

    outer: for (let attempt = 0; attempt < 6; attempt += 1) {
      width = Math.max(1, Math.round(decoded.width * scale))
      height = Math.max(1, Math.round(decoded.height * scale))
      const canvas = draw(decoded.source, width, height)
      for (const quality of QUALITIES) {
        blob = await canvasToBlob(canvas, 'image/jpeg', quality)
        if (blob.size <= TARGET_BYTES) break outer
      }
      scale *= 0.82
      if (width * scale < MIN_EDGE && height * scale < MIN_EDGE) break
    }

    if (!blob) throw new Error('image-encode-failed')
    const id = await hashBlob(blob)
    const dataUrl = await blobToDataUrl(blob)
    return { id, blob, width, height, bytes: blob.size, dataUrl }
  } finally {
    decoded.close()
  }
}

export function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result))
    reader.onerror = () => reject(new Error('image-read-failed'))
    reader.readAsDataURL(blob)
  })
}

export async function hashBlob(blob: Blob): Promise<string> {
  try {
    const buffer = await blob.arrayBuffer()
    const digest = await crypto.subtle.digest('SHA-256', buffer)
    return [...new Uint8Array(digest)]
      .map((byte) => byte.toString(16).padStart(2, '0'))
      .join('')
      .slice(0, 40)
  } catch {
    return `fallback-${blob.size}-${Date.now().toString(36)}`
  }
}

export function hashString(value: string): string {
  let hash = 2166136261
  for (let index = 0; index < value.length; index += 1) {
    hash ^= value.charCodeAt(index)
    hash = Math.imul(hash, 16777619)
  }
  return (hash >>> 0).toString(36)
}

/* ------------------------------- local store ------------------------------ */

const urlCache = new Map<string, string>()

export async function savePageImage(prepared: PreparedImage): Promise<void> {
  const db = getDb()
  if (!db) return
  try {
    await db.images.put({
      id: prepared.id,
      blob: prepared.blob,
      width: prepared.width,
      height: prepared.height,
      bytes: prepared.bytes,
      createdAt: Date.now(),
    })
  } catch {
    // Cache failure must not block translation.
  }
}

export async function getPageImage(id: string) {
  const db = getDb()
  if (!db) return undefined
  try {
    return await db.images.get(id)
  } catch {
    return undefined
  }
}

export async function getPageImageUrl(id: string): Promise<string | undefined> {
  const cached = urlCache.get(id)
  if (cached) return cached
  const record = await getPageImage(id)
  if (!record) return undefined
  const url = URL.createObjectURL(record.blob)
  urlCache.set(id, url)
  return url
}

export async function getPageImageDataUrl(id: string): Promise<string | undefined> {
  const record = await getPageImage(id)
  if (!record) return undefined
  return blobToDataUrl(record.blob)
}

export async function countImages(): Promise<number> {
  const db = getDb()
  if (!db) return 0
  try {
    return await db.images.count()
  } catch {
    return 0
  }
}

export async function imageStorageBytes(): Promise<number> {
  const db = getDb()
  if (!db) return 0
  try {
    const records = await db.images.toArray()
    return records.reduce((total, record) => total + record.bytes, 0)
  } catch {
    return 0
  }
}

export async function clearImages(): Promise<void> {
  const db = getDb()
  if (!db) return
  await db.images.clear()
  for (const [id, url] of urlCache) {
    URL.revokeObjectURL(url)
    urlCache.delete(id)
  }
}

export function releasePageImageUrl(id: string): void {
  const url = urlCache.get(id)
  if (url) {
    URL.revokeObjectURL(url)
    urlCache.delete(id)
  }
}
