import { AUDIO_PRESETS, PRESET_BY_ID, type AudioPreset } from './catalog'

/**
 * Applies the reader's saved preset order. Ids missing from the order (new or
 * restored presets) keep their catalogue order at the end; ids in the order
 * that no longer exist are ignored.
 */
export function orderAudioPresets(
  presets: readonly AudioPreset[],
  order: readonly string[],
): AudioPreset[] {
  if (order.length === 0) return [...presets]
  const byId = new Map(presets.map((preset) => [preset.id, preset]))
  const ordered: AudioPreset[] = []
  for (const id of order) {
    const preset = byId.get(id)
    if (!preset) continue
    ordered.push(preset)
    byId.delete(id)
  }
  for (const preset of presets) {
    if (byId.has(preset.id)) ordered.push(preset)
  }
  return ordered
}

export function listAudioPresets(
  customPresets: readonly AudioPreset[],
  presetOverrides: Readonly<Record<string, AudioPreset>>,
  presetOrder: readonly string[] = [],
): AudioPreset[] {
  const presets = [
    ...AUDIO_PRESETS.map((preset) => presetOverrides[preset.id] ?? preset),
    ...customPresets,
  ]
  return orderAudioPresets(presets, presetOrder)
}

export function resolveAudioPreset(
  id: string,
  customPresets: readonly AudioPreset[],
  presetOverrides: Readonly<Record<string, AudioPreset>>,
): AudioPreset | undefined {
  return customPresets.find((preset) => preset.id === id) ??
    presetOverrides[id] ??
    PRESET_BY_ID.get(id)
}

export function fallbackDeletedTrack(
  preset: AudioPreset,
  deletedTrackIds: ReadonlySet<string>,
): AudioPreset {
  if (!preset.musicId || !deletedTrackIds.has(preset.musicId)) return preset
  const defaultTrack = AUDIO_PRESETS.find((candidate) => candidate.id === preset.id)?.musicId ?? null
  return { ...preset, musicId: defaultTrack }
}
