import { AUDIO_PRESETS, PRESET_BY_ID, type AudioPreset } from './catalog'

export function listAudioPresets(
  customPresets: readonly AudioPreset[],
  presetOverrides: Readonly<Record<string, AudioPreset>>,
): AudioPreset[] {
  return [
    ...AUDIO_PRESETS.map((preset) => presetOverrides[preset.id] ?? preset),
    ...customPresets,
  ]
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
