import { getDb, isStorageAvailable } from '@/lib/db'

const MAX_LOCAL_AUDIO_BYTES = 30 * 1024 * 1024
const ALLOWED_TYPES = new Set([
  'audio/mpeg',
  'audio/mp3',
  'audio/ogg',
  'audio/wav',
  'audio/x-wav',
  'audio/mp4',
  'audio/x-m4a',
  'audio/aac',
  'audio/webm',
])

const objectUrls = new Map<string, string>()

export interface LocalAudioSummary {
  trackId: string
  name: string
  size: number
  type: string
  updatedAt: number
}

export const PERSONAL_AUDIO_PREFIX = 'local-audio:'

export function validateAudioFile(file: File): string | null {
  if (file.size > MAX_LOCAL_AUDIO_BYTES) return 'audio-too-large'
  const type = file.type.toLowerCase()
  if (type && !ALLOWED_TYPES.has(type)) return 'audio-type'
  if (!/\.(mp3|ogg|oga|wav|m4a|aac|webm)$/i.test(file.name)) return 'audio-type'
  return null
}

export async function listAudioAssets(): Promise<LocalAudioSummary[]> {
  const db = getDb()
  if (!db) return []
  try {
    const records = await db.audioAssets.toArray()
    return records
      .map((record) => ({
        trackId: record.trackId,
        name: record.name,
        size: record.size,
        type: record.type,
        updatedAt: record.updatedAt,
      }))
      .sort((a, b) => b.updatedAt - a.updatedAt)
  } catch {
    return []
  }
}

export async function listPersonalAudioTracks(): Promise<LocalAudioSummary[]> {
  const db = getDb()
  if (!db) return []
  try {
    const records = await db.localAudioTracks.toArray()
    return records
      .map((record) => ({
        trackId: record.id,
        name: record.name,
        size: record.size,
        type: record.type,
        updatedAt: record.updatedAt,
      }))
      .sort((a, b) => b.updatedAt - a.updatedAt)
  } catch {
    return []
  }
}

export async function loadAudioAssetUrl(trackId: string): Promise<string | undefined> {
  const cached = objectUrls.get(trackId)
  if (cached) return cached
  const db = getDb()
  if (!db) return undefined
  try {
    const record = await db.audioAssets.get(trackId)
    if (!record) return undefined
    const url = URL.createObjectURL(record.blob)
    objectUrls.set(trackId, url)
    return url
  } catch {
    return undefined
  }
}

export async function loadPersonalAudioTrackUrl(trackId: string): Promise<string | undefined> {
  const cached = objectUrls.get(trackId)
  if (cached) return cached
  const db = getDb()
  if (!db) return undefined
  try {
    const record = await db.localAudioTracks.get(trackId)
    if (!record) return undefined
    const url = URL.createObjectURL(record.blob)
    objectUrls.set(trackId, url)
    return url
  } catch {
    return undefined
  }
}

export async function saveAudioAsset(trackId: string, file: File): Promise<void> {
  const db = getDb()
  if (!db || !isStorageAvailable()) throw new Error('storage-unavailable')
  const validation = validateAudioFile(file)
  if (validation) throw new Error(validation)

  await db.audioAssets.put({
    trackId,
    blob: file,
    name: file.name,
    type: file.type || 'audio/mpeg',
    size: file.size,
    updatedAt: Date.now(),
  })

  revokeObjectUrl(trackId)
}

/**
 * Adds a personal track rather than replacing one fixed catalogue slot.
 * The blob stays in this browser's IndexedDB and never leaves the device.
 */
export async function addAudioToLibrary(file: File): Promise<string> {
  const validation = validateAudioFile(file)
  if (validation) throw new Error(validation)
  const id = `${PERSONAL_AUDIO_PREFIX}${crypto.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(36).slice(2)}`}`
  const db = getDb()
  if (!db || !isStorageAvailable()) throw new Error('storage-unavailable')
  await db.localAudioTracks.put({
    id,
    blob: file,
    name: file.name,
    type: file.type || 'audio/mpeg',
    size: file.size,
    createdAt: Date.now(),
    updatedAt: Date.now(),
  })
  return id
}

export async function removePersonalAudioTrack(trackId: string): Promise<void> {
  const db = getDb()
  if (!db) return
  await db.localAudioTracks.delete(trackId)
  revokeObjectUrl(trackId)
}

export async function removeAudioAsset(trackId: string): Promise<void> {
  const db = getDb()
  if (!db) return
  await db.audioAssets.delete(trackId)
  revokeObjectUrl(trackId)
}

export async function clearAudioAssets(): Promise<void> {
  const db = getDb()
  if (!db) return
  await Promise.all([db.audioAssets.clear(), db.localAudioTracks.clear()])
  for (const trackId of [...objectUrls.keys()]) revokeObjectUrl(trackId)
}

function revokeObjectUrl(trackId: string): void {
  const url = objectUrls.get(trackId)
  if (url) {
    URL.revokeObjectURL(url)
    objectUrls.delete(trackId)
  }
}

export async function getAudioStorageSize(): Promise<number> {
  const db = getDb()
  if (!db) return 0
  try {
    const [replacements, tracks] = await Promise.all([
      db.audioAssets.toArray(),
      db.localAudioTracks.toArray(),
    ])
    return [...replacements, ...tracks].reduce((total, record) => total + record.size, 0)
  } catch {
    return 0
  }
}

export function clearObjectUrlCache(): void {
  for (const trackId of [...objectUrls.keys()]) revokeObjectUrl(trackId)
}
