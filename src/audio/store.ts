import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import {
  AMBIENCE_BY_ID,
  AMBIENCE_LAYERS,
  AUDIO_PRESETS,
  MUSIC_TRACKS,
  trackSourceById,
  type AudioPreset,
} from './catalog'
import { fallbackDeletedTrack, listAudioPresets, resolveAudioPreset } from './presetMix'
import { audioEngine, type MusicStatus } from './engine'
import {
  loadAudioAssetUrl,
  listAudioAssets,
  listPersonalAudioTracks,
  loadPersonalAudioTrackUrl,
  removeAudioAsset,
  removePersonalAudioTrack,
  saveAudioAsset,
  validateAudioFile,
  addAudioToLibrary,
  type LocalAudioSummary,
} from './localLibrary'
import { checkAudioAvailability } from './availability'

interface AudioState {
  ready: boolean
  musicTrackId: string | null
  musicStatus: MusicStatus
  musicVolume: number
  masterVolume: number
  muted: boolean
  /** Desired volumes (persisted, also before playback resumes). */
  ambience: Record<string, number>
  /** Volumes of layers currently loaded by the engine. */
  activeAmbience: Record<string, number>
  loadingTrackId: string | null
  missing: Record<string, boolean>
  localAssetIds: string[]
  localTracks: LocalAudioSummary[]
  presetId: string | null
  customPresets: AudioPreset[]
  presetOverrides: Record<string, AudioPreset>
  /** Reader-defined preset order; ids missing from it keep catalogue order. */
  presetOrder: string[]
  hasSavedMix: boolean
  /** True when the whole mix was paused (music + layers) and can resume. */
  mixPaused: boolean
  /** Sync stamp for the cloud preset mix; 0 means never edited or synced. */
  presetsUpdatedAt: number

  init: () => Promise<void>
  playTrack: (id: string) => Promise<void>
  toggleTrack: (id: string) => Promise<void>
  pauseMusic: () => void
  stopMusic: () => void
  resumeSaved: () => Promise<void>
  dismissSaved: () => void

  startAmbience: (id: string, volume?: number) => Promise<void>
  toggleAmbience: (id: string) => Promise<void>
  /** Stop one layer but remember its desired volume so it can resume. */
  pauseAmbience: (id: string) => void
  resumeAmbience: (id: string) => void
  setAmbienceVolume: (id: string, volume: number) => void
  stopAmbience: (id: string) => void
  applyPreset: (id: string) => Promise<void>
  /** Tap a preset: starts the whole mix, or stops music + layers if it is on. */
  togglePreset: (id: string) => Promise<void>
  /** Pause the whole mix, keeping the preset and desired layers for resume. */
  pauseMix: () => void
  resumeMix: () => Promise<void>
  toggleMix: () => Promise<void>
  savePreset: (preset: AudioPreset) => void
  removePreset: (id: string) => void
  resetPreset: (id: string) => void
  /** Move a preset one position up (-1) or down (1) in the reader's order. */
  movePreset: (id: string, direction: -1 | 1) => void
  stopAll: () => void

  setMasterVolume: (volume: number) => void
  setMusicVolume: (volume: number) => void
  setMuted: (muted: boolean) => void

  refreshLibrary: () => Promise<void>
  assignLocalAudio: (id: string, file: File) => Promise<void>
  removeLocalAudio: (id: string) => Promise<void>
  addLocalTrack: (file: File) => Promise<string>
  removeLocalTrack: (id: string) => Promise<void>
  forgetLocalAudio: () => void
  verifyAvailability: () => Promise<void>
}

let initialized = false
let presetApplyGeneration = 0

/** Music or any ambience layer is actually audible right now. */
function mixIsPlaying(state: Pick<AudioState, 'musicStatus' | 'activeAmbience'>): boolean {
  return (
    state.musicStatus === 'playing' ||
    state.musicStatus === 'loading' ||
    Object.values(state.activeAmbience).some((volume) => volume > 0.01)
  )
}

async function resolveAudioUrl(id: string): Promise<string | undefined> {
  const local = await loadAudioAssetUrl(id)
  const personal = local ?? await loadPersonalAudioTrackUrl(id)
  return personal ?? trackSourceById(id)
}

export const useAudioStore = create<AudioState>()(
  persist(
    (set, get) => ({
      ready: false,
      musicTrackId: null,
      musicStatus: 'idle',
      musicVolume: 0.7,
      masterVolume: 0.8,
      muted: false,
      ambience: {},
      activeAmbience: {},
      loadingTrackId: null,
      missing: {},
      localAssetIds: [],
      localTracks: [],
      presetId: null,
      customPresets: [],
      presetOverrides: {},
      presetOrder: [],
      hasSavedMix: false,
      mixPaused: false,
      presetsUpdatedAt: 0,

      async init() {
        if (initialized) return
        initialized = true

        audioEngine.setMasterVolume(get().masterVolume)
        audioEngine.setMuted(get().muted)
        audioEngine.setMusicVolume(get().musicVolume)

        audioEngine.subscribe((snapshot) => {
          set((state) => {
            const missing = { ...state.missing }
            for (const id of snapshot.missing) missing[id] = true
            const ambience = { ...state.ambience }
            for (const id of snapshot.missing) {
              if (ambience[id] !== undefined) ambience[id] = 0
            }
            return {
              musicStatus: snapshot.musicStatus,
              loadingTrackId: snapshot.loadingTrackId,
              activeAmbience: snapshot.ambience,
              missing,
              ambience,
              ...(snapshot.musicStatus === 'playing' && snapshot.musicTrackId
                ? { musicTrackId: snapshot.musicTrackId }
                : {}),
            }
          })
        })

        const [assets, localTracks] = await Promise.all([listAudioAssets(), listPersonalAudioTracks()])
        set({
          localAssetIds: assets.map((asset) => asset.trackId),
          localTracks,
          ready: true,
          hasSavedMix: Boolean(get().musicTrackId || Object.values(get().ambience).some((v) => v > 0)),
          missing: { ...get().missing },
        })
      },

      async playTrack(id: string) {
        const url = await resolveAudioUrl(id)
        set({ presetId: null, mixPaused: false })
        if (!url) {
          set((state) => ({ missing: { ...state.missing, [id]: true } }))
          return
        }
        set((state) => ({
          musicTrackId: id,
          missing: { ...state.missing, [id]: false },
        }))
        await audioEngine.playMusic(id, url)
      },

      async toggleTrack(id: string) {
        const { musicTrackId, musicStatus } = get()
        if (musicTrackId === id && (musicStatus === 'playing' || musicStatus === 'loading')) {
          audioEngine.pauseMusic()
          return
        }
        await get().playTrack(id)
      },

      pauseMusic() {
        audioEngine.pauseMusic()
      },

      stopMusic() {
        audioEngine.stopMusic()
        set({ musicTrackId: null, musicStatus: 'idle', loadingTrackId: null, presetId: null })
      },

      async resumeSaved() {
        const { musicTrackId, ambience } = get()
        if (musicTrackId) await get().playTrack(musicTrackId)
        for (const [id, volume] of Object.entries(ambience)) {
          if (volume > 0.01) await get().startAmbience(id, volume)
        }
      },

      dismissSaved() {
        set({ hasSavedMix: false })
      },

      async startAmbience(id: string, volume = 0.5) {
        const url = await resolveAudioUrl(id)
        set((state) => ({
          ambience: { ...state.ambience, [id]: volume },
          presetId: null,
          mixPaused: false,
          missing: { ...state.missing, [id]: false },
        }))
        if (!url) {
          set((state) => ({ missing: { ...state.missing, [id]: true }, ambience: { ...state.ambience, [id]: 0 } }))
          return
        }
        await audioEngine.playAmbience(id, url, volume)
      },

      async toggleAmbience(id: string) {
        const current = get().ambience[id] ?? 0
        if (current > 0) {
          set((state) => ({ ambience: { ...state.ambience, [id]: 0 }, presetId: null }))
          audioEngine.stopAmbience(id)
          return
        }
        await get().startAmbience(id, 0.5)
      },

      /** Stop a layer without losing the volume the user chose for it. */
      pauseAmbience(id: string) {
        set({ presetId: null, mixPaused: false })
        audioEngine.stopAmbience(id)
      },

      resumeAmbience(id: string) {
        const volume = get().ambience[id] ?? 0.35
        void get().startAmbience(id, volume)
      },

      setAmbienceVolume(id: string, volume: number) {
        const clamped = Math.min(1, Math.max(0, volume))
        set((state) => ({
          ambience: { ...state.ambience, [id]: clamped },
          presetId: null,
          mixPaused: false,
        }))
        if (clamped <= 0.01) {
          audioEngine.stopAmbience(id)
          return
        }
        void resolveAudioUrl(id).then((url) => {
          if (!url) {
            set((state) => ({ missing: { ...state.missing, [id]: true } }))
            return
          }
          audioEngine.setAmbienceVolume(id, clamped, url)
        })
      },

      stopAmbience(id: string) {
        set((state) => ({ ambience: { ...state.ambience, [id]: 0 }, presetId: null }))
        audioEngine.stopAmbience(id)
      },

      async applyPreset(id: string) {
        const state = get()
        const preset = resolveAudioPreset(id, state.customPresets, state.presetOverrides)
        if (!preset) return
        if (state.presetId === id && state.musicStatus === 'playing') return
        const generation = ++presetApplyGeneration
        const desired = Object.fromEntries(
          AMBIENCE_LAYERS.map((layer) => [
            layer.id,
            preset.ambience.find((item) => item.id === layer.id)?.volume ?? 0,
          ]),
        )

        for (const activeId of Object.keys(state.activeAmbience)) {
          if (!desired[activeId]) audioEngine.stopAmbience(activeId)
        }

        set({ presetId: id, ambience: desired, hasSavedMix: true, mixPaused: false })
        if (preset.musicId) {
          const url = await resolveAudioUrl(preset.musicId)
          if (generation !== presetApplyGeneration) return
          if (url) {
            set((current) => ({
              musicTrackId: preset.musicId,
              missing: { ...current.missing, [preset.musicId as string]: false },
            }))
            await audioEngine.playMusic(preset.musicId, url)
          } else {
            set((current) => ({
              missing: { ...current.missing, [preset.musicId as string]: true },
            }))
          }
        } else {
          audioEngine.stopMusic()
          set({ musicTrackId: null, musicStatus: 'idle', loadingTrackId: null })
        }
        for (const layer of preset.ambience) {
          const url = await resolveAudioUrl(layer.id)
          if (generation !== presetApplyGeneration) return
          if (url) {
            set((current) => ({
              missing: { ...current.missing, [layer.id]: false },
            }))
            await audioEngine.playAmbience(layer.id, url, layer.volume)
          } else {
            set((current) => ({
              missing: { ...current.missing, [layer.id]: true },
              ambience: { ...current.ambience, [layer.id]: 0 },
            }))
          }
        }
        if (generation === presetApplyGeneration) set({ presetId: id, mixPaused: false })
      },

      async togglePreset(id: string) {
        const state = get()
        if (state.presetId === id && mixIsPlaying(state)) {
          // A second tap stops the whole scene: music and every ambience layer.
          get().stopAll()
          return
        }
        await get().applyPreset(id)
      },

      pauseMix() {
        const state = get()
        if (!mixIsPlaying(state)) return
        const musicWasPlaying =
          state.musicStatus === 'playing' || state.musicStatus === 'loading'
        audioEngine.pauseMusic()
        for (const [id, volume] of Object.entries(state.activeAmbience)) {
          if (volume > 0.01) audioEngine.stopAmbience(id)
        }
        set({
          activeAmbience: {},
          musicStatus: musicWasPlaying ? 'paused' : 'idle',
          loadingTrackId: null,
          mixPaused: true,
        })
      },

      async resumeMix() {
        const state = get()
        if (!state.mixPaused) return
        set({ mixPaused: false })
        if (state.presetId) {
          await get().applyPreset(state.presetId)
          return
        }
        if (state.musicTrackId) await get().playTrack(state.musicTrackId)
        for (const [id, volume] of Object.entries(state.ambience)) {
          if (volume > 0.01) await get().startAmbience(id, volume)
        }
      },

      async toggleMix() {
        const state = get()
        if (mixIsPlaying(state)) get().pauseMix()
        else await get().resumeMix()
      },

      savePreset(preset) {
        const wasActive = get().presetId === preset.id
        if (AUDIO_PRESETS.some((candidate) => candidate.id === preset.id)) {
          set((state) => ({
            presetOverrides: { ...state.presetOverrides, [preset.id]: preset },
            presetId: wasActive ? null : state.presetId,
            presetsUpdatedAt: Date.now(),
          }))
          if (wasActive) void get().applyPreset(preset.id)
          return
        }
        set((state) => ({
          customPresets: [
            ...state.customPresets.filter((candidate) => candidate.id !== preset.id),
            preset,
          ],
          presetId: wasActive ? null : state.presetId,
          presetsUpdatedAt: Date.now(),
        }))
        if (wasActive) void get().applyPreset(preset.id)
      },

      removePreset(id) {
        if (AUDIO_PRESETS.some((candidate) => candidate.id === id)) return
        set((state) => ({
          customPresets: state.customPresets.filter((preset) => preset.id !== id),
          presetOrder: state.presetOrder.filter((presetId) => presetId !== id),
          presetId: state.presetId === id ? null : state.presetId,
          presetsUpdatedAt: Date.now(),
        }))
      },

      resetPreset(id) {
        const wasActive = get().presetId === id
        set((state) => {
          const presetOverrides = { ...state.presetOverrides }
          delete presetOverrides[id]
          return {
            presetOverrides,
            presetId: wasActive ? null : state.presetId,
            presetsUpdatedAt: Date.now(),
          }
        })
        if (wasActive) void get().applyPreset(id)
      },

      movePreset(id, direction) {
        const state = get()
        const ids = listAudioPresets(state.customPresets, state.presetOverrides, state.presetOrder).map(
          (preset) => preset.id,
        )
        const index = ids.indexOf(id)
        const target = index + direction
        if (index < 0 || target < 0 || target >= ids.length) return
        const next = [...ids]
        ;[next[index], next[target]] = [next[target], next[index]]
        set({ presetOrder: next, presetsUpdatedAt: Date.now() })
      },

      stopAll() {
        audioEngine.stopAll()
        set({
          musicTrackId: null,
          musicStatus: 'idle',
          loadingTrackId: null,
          ambience: {},
          activeAmbience: {},
          presetId: null,
          hasSavedMix: false,
          mixPaused: false,
        })
      },

      setMasterVolume(volume: number) {
        const clamped = Math.min(1, Math.max(0, volume))
        audioEngine.setMasterVolume(clamped)
        set({ masterVolume: clamped, muted: clamped === 0 ? get().muted : false })
      },

      setMusicVolume(volume: number) {
        const clamped = Math.min(1, Math.max(0, volume))
        audioEngine.setMusicVolume(clamped)
        set({ musicVolume: clamped })
      },

      setMuted(muted: boolean) {
        audioEngine.setMuted(muted)
        set({ muted })
      },

      async refreshLibrary() {
        const [assets, localTracks] = await Promise.all([listAudioAssets(), listPersonalAudioTracks()])
        set({
          localAssetIds: assets.map((asset) => asset.trackId),
          localTracks,
        })
      },

      async assignLocalAudio(id: string, file: File) {
        const problem = validateAudioFile(file)
        if (problem) throw new Error(problem)
        await saveAudioAsset(id, file)
        await get().refreshLibrary()
        set((state) => ({ missing: { ...state.missing, [id]: false } }))

        const url = await resolveAudioUrl(id)
        if (!url) return

        if (get().musicTrackId === id) {
          await audioEngine.playMusic(id, url, { force: true })
          return
        }
        const ambience = get().ambience[id]
        if (ambience && ambience > 0) {
          await audioEngine.playAmbience(id, url, ambience, { force: true })
        }
      },

      async removeLocalAudio(id: string) {
        await removeAudioAsset(id)
        await get().refreshLibrary()
        if (get().musicTrackId === id) {
          audioEngine.stopMusic()
          set({ musicTrackId: null, musicStatus: 'idle', activeAmbience: get().activeAmbience })
        }
        if ((get().ambience[id] ?? 0) > 0) {
          audioEngine.stopAmbience(id)
          set((state) => ({ ambience: { ...state.ambience, [id]: 0 } }))
        }
        set((state) => ({ missing: { ...state.missing, [id]: false } }))
      },

      async addLocalTrack(file: File) {
        const id = await addAudioToLibrary(file)
        await get().refreshLibrary()
        return id
      },

      async removeLocalTrack(id: string) {
        await removePersonalAudioTrack(id)
        if (get().musicTrackId === id) {
          audioEngine.stopMusic()
          set({ musicTrackId: null, musicStatus: 'idle', loadingTrackId: null })
        }
        set((state) => {
          const removedIds = new Set([id])
          return {
            customPresets: state.customPresets.map((preset) => fallbackDeletedTrack(preset, removedIds)),
            presetOverrides: Object.fromEntries(
              Object.entries(state.presetOverrides).map(([presetId, preset]) => [
                presetId,
                fallbackDeletedTrack(preset, removedIds),
              ]),
            ),
          }
        })
        await get().refreshLibrary()
      },

      forgetLocalAudio() {
        const removedIds = new Set(get().localTracks.map((track) => track.trackId))
        set((state) => ({
          localTracks: [],
          localAssetIds: [],
          customPresets: state.customPresets.map((preset) => fallbackDeletedTrack(preset, removedIds)),
          presetOverrides: Object.fromEntries(
            Object.entries(state.presetOverrides).map(([presetId, preset]) => [
              presetId,
              fallbackDeletedTrack(preset, removedIds),
            ]),
          ),
        }))
      },

      async verifyAvailability() {
        if (typeof fetch === 'undefined') return
        const available = await checkAudioAvailability(get().localAssetIds)
        set((state) => {
          const missing = { ...state.missing }
          for (const [id, ok] of Object.entries(available)) {
            missing[id] = !ok
          }
          return { missing }
        })
      },
    }),
    {
      name: 'btp.audio',
      version: 2,
      partialize: (state) => ({
        musicTrackId: state.musicTrackId,
        presetId: state.presetId,
        musicVolume: state.musicVolume,
        masterVolume: state.masterVolume,
        muted: state.muted,
        ambience: state.ambience,
        customPresets: state.customPresets,
        presetOverrides: state.presetOverrides,
        presetOrder: state.presetOrder,
        presetsUpdatedAt: state.presetsUpdatedAt,
      }),
      migrate: (persistedState, version) => {
        const state = persistedState as Partial<AudioState>
        if (version < 2) {
          return {
            ...state,
            customPresets: [],
            presetOverrides: {},
          } as AudioState
        }
        return state as AudioState
      },
    },
  ),
)

export function musicCategoryIsAvailable(categoryId: string): boolean {
  return MUSIC_TRACKS.some((track) => track.category === categoryId)
}

export function ambienceIdsInPreset(presetId: string): string[] {
  return AUDIO_PRESETS.find((preset) => preset.id === presetId)?.ambience.map((layer) => layer.id) ?? []
}

export function ambienceLayerName(id: string): string {
  return AMBIENCE_BY_ID.get(id)?.nameKey ?? id
}
