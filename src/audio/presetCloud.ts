import type { AudioPreset } from './catalog'
import { useAudioStore } from './store'
import { getFirebase } from '@/firebase/client'
import { signedInUser } from '@/store/auth'

/**
 * Cloud copy of the preset mixes (§20.3 item 5). Only the mixer data travels:
 * selected preset, custom presets and built-in overrides. Personal audio blobs,
 * volume levels and the live playback mix stay device-local by design
 * (docs/SOUND_REDESIGN.md). One document per account, last write wins by
 * `updatedAt`, so devices converge without a merge UI.
 */

export interface PresetSyncResult {
  pulled: boolean
  pushed: boolean
}

/** Document shape at users/{uid}/audio/presets. */
interface CloudPresetMix {
  presetId: string | null
  customPresets: AudioPreset[]
  presetOverrides: Record<string, AudioPreset>
  presetOrder: string[]
  updatedAt: number
}

async function requireUid(): Promise<string> {
  const user = signedInUser()
  if (!user) throw new Error('Not signed in.')
  return user.uid
}

function asRecord(value: unknown): Record<string, unknown> | null {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null
}

function coerceAmbience(value: unknown): AudioPreset['ambience'] {
  if (!Array.isArray(value)) return []
  const layers: AudioPreset['ambience'] = []
  for (const item of value) {
    const layer = asRecord(item)
    if (!layer) continue
    const id = layer.id
    const volume = layer.volume
    if (typeof id !== 'string' || !id) continue
    if (typeof volume !== 'number' || !Number.isFinite(volume)) continue
    layers.push({ id, volume: Math.min(1, Math.max(0, volume)) })
  }
  return layers
}

/** Keeps only values that can safely replace a preset in the store. */
function coercePreset(value: unknown): AudioPreset | null {
  const data = asRecord(value)
  if (!data) return null
  const id = data.id
  const name = data.name
  if (typeof id !== 'string' || !id) return null
  if (typeof name !== 'string' || !name) return null
  const description = data.description
  const musicId = data.musicId
  const image = data.image
  const preset: AudioPreset = {
    id,
    name,
    description: typeof description === 'string' ? description : '',
    musicId: typeof musicId === 'string' && musicId ? musicId : null,
    ambience: coerceAmbience(data.ambience),
  }
  if (typeof image === 'string' && image) preset.image = image
  return preset
}

function coerceOverrides(value: unknown): Record<string, AudioPreset> {
  const data = asRecord(value)
  if (!data) return {}
  const overrides: Record<string, AudioPreset> = {}
  for (const [key, entry] of Object.entries(data)) {
    const preset = coercePreset(entry)
    // Overrides are looked up by id, so a mismatched key could never apply.
    if (preset && preset.id === key) overrides[key] = preset
  }
  return overrides
}

/**
 * Defensive read of the cloud document. Returns null when the document is not
 * usable (wrong shape or no numeric stamp), so the local mix overwrites it.
 */
function coerceCloudMix(value: unknown): CloudPresetMix | null {
  const data = asRecord(value)
  if (!data) return null
  const updatedAt = data.updatedAt
  if (typeof updatedAt !== 'number' || !Number.isFinite(updatedAt)) return null

  const customPresets: AudioPreset[] = []
  if (Array.isArray(data.customPresets)) {
    for (const entry of data.customPresets) {
      const preset = coercePreset(entry)
      if (preset) customPresets.push(preset)
    }
  }

  const presetId = data.presetId
  const presetOrder = Array.isArray(data.presetOrder)
    ? data.presetOrder.filter((id): id is string => typeof id === 'string' && id.length > 0)
    : []
  return {
    presetId: typeof presetId === 'string' && presetId ? presetId : null,
    customPresets,
    presetOverrides: coerceOverrides(data.presetOverrides),
    presetOrder,
    updatedAt,
  }
}

/**
 * One-shot sync of the preset mixes with the signed-in account. Pushes when the
 * local stamp is newer (or the cloud document is missing), pulls when the cloud
 * is newer, and does nothing when both stamps match. Never touches playback:
 * store changes are data-only, so a playing mix keeps playing.
 */
export async function syncPresets(): Promise<PresetSyncResult> {
  const uid = await requireUid()
  const { db } = await getFirebase()
  const { doc, getDoc, setDoc } = await import('firebase/firestore')

  const reference = doc(db, 'users', uid, 'audio', 'presets')
  const snapshot = await getDoc(reference)
  const cloud = snapshot.exists() ? coerceCloudMix(snapshot.data()) : null

  const state = useAudioStore.getState()
  const localStamp = state.presetsUpdatedAt
  const cloudStamp = cloud?.updatedAt ?? 0

  if (!cloud || cloudStamp < localStamp) {
    const payload: CloudPresetMix = {
      presetId: state.presetId,
      customPresets: state.customPresets,
      presetOverrides: state.presetOverrides,
      presetOrder: state.presetOrder,
      // Monotonic even if clocks disagree, so the next sync sees a clear winner.
      updatedAt: Math.max(localStamp, cloudStamp) + 1,
    }
    await setDoc(reference, payload)
    return { pulled: false, pushed: true }
  }

  if (cloudStamp > localStamp) {
    useAudioStore.setState({
      presetId: cloud.presetId,
      customPresets: cloud.customPresets,
      presetOverrides: cloud.presetOverrides,
      presetOrder: cloud.presetOrder,
      presetsUpdatedAt: cloud.updatedAt,
    })
    return { pulled: true, pushed: false }
  }

  return { pulled: false, pushed: false }
}
