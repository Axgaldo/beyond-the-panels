import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import {
  AMBIENCE_BY_ID,
  AUDIO_PRESETS,
  MUSIC_TRACKS,
  PRESET_BY_ID,
  trackSourceById,
} from './catalog'
import { audioEngine, type MusicStatus } from './engine'
import {
  loadAudioAssetUrl,
  listAudioAssets,
  removeAudioAsset,
  saveAudioAsset,
  validateAudioFile,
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
  presetId: string | null
  hasSavedMix: boolean

  init: () => Promise<void>
  playTrack: (id: string) => Promise<void>
  toggleTrack: (id: string) => Promise<void>
  pauseMusic: () => void
  stopMusic: () => void
  resumeSaved: () => Promise<void>
  dismissSaved: () => void

  startAmbience: (id: string, volume?: number) => Promise<void>
  toggleAmbience: (id: string) => Promise<void>
  setAmbienceVolume: (id: string, volume: number) => void
  stopAmbience: (id: string) => void
  applyPreset: (id: string) => Promise<void>
  stopAll: () => void

  setMasterVolume: (volume: number) => void
  setMusicVolume: (volume: number) => void
  setMuted: (muted: boolean) => void

  refreshLibrary: () => Promise<void>
  assignLocalAudio: (id: string, file: File) => Promise<void>
  removeLocalAudio: (id: string) => Promise<void>
  verifyAvailability: () => Promise<void>
}

let initialized = false

async function resolveAudioUrl(id: string): Promise<string | undefined> {
  const local = await loadAudioAssetUrl(id)
  return local ?? trackSourceById(id)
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
      presetId: null,
      hasSavedMix: false,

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

        const assets = await listAudioAssets()
        set({
          localAssetIds: assets.map((asset) => asset.trackId),
          ready: true,
          hasSavedMix: Boolean(get().musicTrackId || Object.values(get().ambience).some((v) => v > 0)),
          missing: { ...get().missing },
        })
      },

      async playTrack(id: string) {
        const url = await resolveAudioUrl(id)
        set({ presetId: null })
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

      setAmbienceVolume(id: string, volume: number) {
        const clamped = Math.min(1, Math.max(0, volume))
        set((state) => ({
          ambience: { ...state.ambience, [id]: clamped },
          presetId: null,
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
        const preset = PRESET_BY_ID.get(id)
        if (!preset) return
        const desired: Record<string, number> = {}
        for (const layer of preset.ambience) desired[layer.id] = layer.volume

        for (const activeId of Object.keys(get().activeAmbience)) {
          if (!desired[activeId]) audioEngine.stopAmbience(activeId)
        }

        set({ presetId: id, ambience: desired })
        await get().playTrack(preset.musicId)
        for (const layer of preset.ambience) {
          await get().startAmbience(layer.id, layer.volume)
        }
        set({ presetId: id })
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
        const assets = await listAudioAssets()
        set({ localAssetIds: assets.map((asset) => asset.trackId) })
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
      version: 1,
      partialize: (state) => ({
        musicTrackId: state.musicTrackId,
        musicVolume: state.musicVolume,
        masterVolume: state.masterVolume,
        muted: state.muted,
        ambience: state.ambience,
      }),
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
