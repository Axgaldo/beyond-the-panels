import { useMemo, useState } from 'react'
import {
  Check,
  ChevronDown,
  ChevronUp,
  Library,
  Pencil,
  Plus,
  RotateCcw,
  SlidersHorizontal,
  X,
} from 'lucide-react'
import { useI18n } from '@/i18n'
import { AudioSlider } from '@/components/AudioSlider'
import { Modal } from '@/components/Modal'
import { AudioLibraryModal } from '@/audio/AudioLibrary'
import {
  AMBIENCE_BY_ID,
  AMBIENCE_LAYERS,
  AUDIO_PRESETS,
  MUSIC_TRACKS,
  publicAssetUrl,
  type AudioPreset,
} from '@/audio/catalog'
import { useAudioStore } from '@/audio/store'
import { useMixerSheet } from '@/audio/mixerStore'
import { listAudioPresets } from '@/audio/presetMix'
import { notify } from '@/store/toast'

function newPresetId(): string {
  return `custom-${crypto.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(36).slice(2)}`}`
}

export default function SoundPage() {
  const { t, formatNumber } = useI18n()
  const [libraryOpen, setLibraryOpen] = useState(false)
  const [editListOpen, setEditListOpen] = useState(false)
  const [editingPreset, setEditingPreset] = useState<AudioPreset | null>(null)
  const [isCreatingPreset, setIsCreatingPreset] = useState(false)
  const openMixer = useMixerSheet((state) => state.openMixer)

  const musicTrackId = useAudioStore((state) => state.musicTrackId)
  const activeAmbience = useAudioStore((state) => state.activeAmbience)
  const presetId = useAudioStore((state) => state.presetId)
  const localTracks = useAudioStore((state) => state.localTracks)
  const customPresets = useAudioStore((state) => state.customPresets)
  const presetOverrides = useAudioStore((state) => state.presetOverrides)
  const presetOrder = useAudioStore((state) => state.presetOrder)
  const togglePreset = useAudioStore((state) => state.togglePreset)
  const savePreset = useAudioStore((state) => state.savePreset)
  const removePreset = useAudioStore((state) => state.removePreset)
  const resetPreset = useAudioStore((state) => state.resetPreset)
  const movePreset = useAudioStore((state) => state.movePreset)

  const presets = useMemo(
    () => listAudioPresets(customPresets, presetOverrides, presetOrder),
    [customPresets, presetOverrides, presetOrder],
  )

  const openCreatePreset = () => {
    const ambience = Object.entries(activeAmbience)
      .filter(([, volume]) => volume > 0.01)
      .map(([id, volume]) => ({ id, volume }))
    setEditingPreset({
      id: newPresetId(),
      name: '',
      description: '',
      musicId: musicTrackId,
      ambience,
    })
    setIsCreatingPreset(true)
  }

  const openEditPreset = (preset: AudioPreset) => {
    setEditingPreset({
      ...preset,
      ambience: preset.ambience.map((layer) => ({ ...layer })),
    })
    setIsCreatingPreset(false)
  }

  const updateEditingPreset = (update: Partial<AudioPreset>) => {
    setEditingPreset((current) => (current ? { ...current, ...update } : current))
  }

  const toggleEditingLayer = (id: string, checked: boolean) => {
    setEditingPreset((current) => {
      if (!current) return current
      const currentVolume = current.ambience.find((layer) => layer.id === id)?.volume ?? 0
      const ambience = checked
        ? [...current.ambience.filter((layer) => layer.id !== id), { id, volume: currentVolume || 0.35 }]
        : current.ambience.filter((layer) => layer.id !== id)
      return { ...current, ambience }
    })
  }

  const setEditingLayerVolume = (id: string, volume: number) => {
    setEditingPreset((current) =>
      current
        ? {
            ...current,
            ambience: current.ambience.map((layer) => (layer.id === id ? { ...layer, volume } : layer)),
          }
        : current,
    )
  }

  const commitPreset = () => {
    if (!editingPreset || !editingPreset.name.trim()) return
    savePreset({
      ...editingPreset,
      name: editingPreset.name.trim(),
      description: editingPreset.description.trim(),
      ambience: editingPreset.ambience.filter((layer) => layer.volume > 0.01),
    })
    notify(t('audio.presetSaved'), 'success')
    setEditingPreset(null)
    setIsCreatingPreset(false)
  }

  const getPresetImage = (preset: AudioPreset) => {
    const layer = preset.ambience[0] ? AMBIENCE_BY_ID.get(preset.ambience[0].id) : undefined
    return publicAssetUrl(preset.image ?? layer?.image ?? 'images/ambience/space.webp')
  }

  return (
    <div className="mx-auto max-w-6xl pb-5">
      <header className="mb-4 px-1 sm:mb-5">
        <h1 className="font-display text-[clamp(2rem,5vw,3rem)] leading-none text-star">
          {t('sound.title')}
        </h1>
      </header>

      <section>
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 sm:gap-3 lg:grid-cols-4">
          {presets.map((preset) => {
            const active = presetId === preset.id
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() => void togglePreset(preset.id)}
                aria-pressed={active}
                className="group min-w-0 text-left"
              >
                <span
                  className={`relative block aspect-square overflow-hidden rounded-2xl border bg-[#100e16] transition ${
                    active
                      ? 'border-comic-yellow ring-2 ring-comic-yellow/30'
                      : 'border-line/60 group-hover:border-line'
                  }`}
                >
                  <img
                    src={getPresetImage(preset)}
                    alt=""
                    loading="lazy"
                    className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.04]"
                  />
                  <span className="absolute inset-0 bg-gradient-to-t from-black/45 via-transparent to-transparent" />
                  {active && (
                    <span className="absolute right-2 top-2 flex h-5 w-5 items-center justify-center rounded-full bg-comic-yellow text-ink shadow">
                      <Check size={12} strokeWidth={3} />
                    </span>
                  )}
                </span>
                <span className="mt-1.5 line-clamp-2 min-h-[2.2em] px-0.5 text-balance text-center font-display text-[17px] leading-[1.05] tracking-[0.05em] text-star sm:text-xl">
                  {preset.name}
                </span>
              </button>
            )
          })}
        </div>
      </section>

      <div className="mt-6 flex flex-wrap items-center justify-center gap-2 border-t border-line/50 pt-4">
        <button type="button" className="btn btn-secondary btn-sm" onClick={openCreatePreset}>
          <Plus size={12} />
          {t('audio.createPreset')}
        </button>
        <button
          type="button"
          className="btn btn-secondary btn-sm"
          onClick={() => setEditListOpen(true)}
        >
          <Pencil size={12} />
          {t('audio.editPresets')}
        </button>
        <button type="button" className="btn btn-ghost btn-sm" onClick={() => setLibraryOpen(true)}>
          <Library size={12} />
          {t('audio.myTracks')}
        </button>
        <button type="button" className="btn btn-ghost btn-sm" onClick={openMixer}>
          <SlidersHorizontal size={12} />
          {t('audio.adjust')}
        </button>
      </div>

      <Modal
        open={editListOpen}
        onClose={() => setEditListOpen(false)}
        title={t('audio.editPresets')}
        description={t('audio.editPresetsHint')}
        size="sm"
      >
        <ul className="max-h-[55vh] space-y-1 overflow-y-auto">
          {presets.map((preset, index) => (
            <li
              key={preset.id}
              className="flex items-center gap-0.5 rounded-lg hover:bg-white/[0.06]"
            >
              <button
                type="button"
                className="flex min-w-0 flex-1 items-center gap-2 px-2 py-2 text-left"
                onClick={() => {
                  setEditListOpen(false)
                  openEditPreset(preset)
                }}
              >
                <img
                  src={getPresetImage(preset)}
                  alt=""
                  className="h-9 w-9 shrink-0 rounded-md object-cover"
                />
                <span className="min-w-0 flex-1 truncate text-[12px] font-semibold text-star">
                  {preset.name}
                </span>
                <Pencil size={11} className="shrink-0 text-mist/45" />
              </button>
              <button
                type="button"
                className="icon-btn h-8 w-8 shrink-0 disabled:opacity-30"
                onClick={() => movePreset(preset.id, -1)}
                disabled={index === 0}
                aria-label={t('audio.moveUp', { name: preset.name })}
              >
                <ChevronUp size={13} />
              </button>
              <button
                type="button"
                className="icon-btn h-8 w-8 shrink-0 disabled:opacity-30"
                onClick={() => movePreset(preset.id, 1)}
                disabled={index === presets.length - 1}
                aria-label={t('audio.moveDown', { name: preset.name })}
              >
                <ChevronDown size={13} />
              </button>
            </li>
          ))}
        </ul>
      </Modal>

      <Modal
        open={Boolean(editingPreset)}
        onClose={() => {
          setEditingPreset(null)
          setIsCreatingPreset(false)
        }}
        title={isCreatingPreset ? t('audio.createPreset') : t('audio.editPresetTitle')}
        description={t('audio.presetEditorHint')}
        size="lg"
        footer={
          <>
            {!isCreatingPreset && editingPreset && !AUDIO_PRESETS.some((preset) => preset.id === editingPreset.id) && (
              <button
                type="button"
                className="btn btn-ghost mr-auto text-rose-200/75"
                onClick={() => {
                  removePreset(editingPreset.id)
                  setEditingPreset(null)
                }}
              >
                <X size={13} />
                {t('audio.deletePreset')}
              </button>
            )}
            {!isCreatingPreset && editingPreset && Boolean(presetOverrides[editingPreset.id]) && (
              <button
                type="button"
                className="btn btn-ghost mr-auto"
                onClick={() => {
                  resetPreset(editingPreset.id)
                  setEditingPreset(null)
                }}
              >
                <RotateCcw size={13} />
                {t('audio.resetPreset')}
              </button>
            )}
            <button type="button" className="btn btn-secondary" onClick={() => setEditingPreset(null)}>
              {t('common.cancel')}
            </button>
            <button
              type="button"
              className="btn btn-primary"
              onClick={commitPreset}
              disabled={!editingPreset?.name.trim()}
            >
              <Check size={13} />
              {t('common.save')}
            </button>
          </>
        }
      >
        {editingPreset && (
          <div className="space-y-5">
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="block">
                <span className="field-label">{t('audio.presetName')}</span>
                <input
                  className="field mt-1.5"
                  value={editingPreset.name}
                  maxLength={26}
                  onChange={(event) => updateEditingPreset({ name: event.target.value })}
                  placeholder={t('audio.presetNamePlaceholder')}
                />
              </label>
              <label className="block">
                <span className="field-label">{t('audio.presetDescription')}</span>
                <input
                  className="field mt-1.5"
                  value={editingPreset.description}
                  maxLength={90}
                  onChange={(event) => updateEditingPreset({ description: event.target.value })}
                  placeholder={t('audio.presetDescriptionPlaceholder')}
                />
              </label>
            </div>

            <section>
              <div className="mb-2 flex items-center justify-between gap-2">
                <h3 className="font-display text-lg text-star">{t('audio.chooseMusic')}</h3>
                <button type="button" className="text-[10px] text-comic-yellow" onClick={() => setLibraryOpen(true)}>
                  <Plus className="mr-1 inline" size={12} />
                  {t('audio.addTrack')}
                </button>
              </div>
              <select
                className="field field-select"
                value={editingPreset.musicId ?? ''}
                onChange={(event) => updateEditingPreset({ musicId: event.target.value || null })}
              >
                <option value="">{t('sound.noMusic')}</option>
                <optgroup label={t('audio.includedTracks')}>
                  {MUSIC_TRACKS.map((track) => (
                    <option key={track.id} value={track.id}>
                      {track.title}
                    </option>
                  ))}
                </optgroup>
                {localTracks.length > 0 && (
                  <optgroup label={t('audio.personalTracks')}>
                    {localTracks.map((track) => (
                      <option key={track.trackId} value={track.trackId}>
                        {track.name}
                      </option>
                    ))}
                  </optgroup>
                )}
              </select>
              <p className="mt-1.5 text-[10px] text-mist/50">{t('audio.presetMusicHint')}</p>
            </section>

            <section>
              <div className="mb-2">
                <h3 className="font-display text-lg text-star">{t('audio.chooseLayers')}</h3>
                <p className="text-[10px] text-mist/50">{t('audio.chooseLayersHint')}</p>
              </div>
              <div className="space-y-2">
                {AMBIENCE_LAYERS.map((layer) => {
                  const selected = editingPreset.ambience.find((item) => item.id === layer.id)
                  const name = t(layer.nameKey as never)
                  return (
                    <div key={layer.id} className="flex min-w-0 items-center gap-2 rounded-xl border border-line/60 px-2.5 py-2">
                      <input
                        type="checkbox"
                        checked={Boolean(selected)}
                        onChange={(event) => toggleEditingLayer(layer.id, event.target.checked)}
                        aria-label={name}
                        className="h-4 w-4 accent-yellow-300"
                      />
                      <span className="w-24 shrink-0 truncate text-[11px] font-medium text-star">{name}</span>
                      <AudioSlider
                        value={selected?.volume ?? 0}
                        onChange={(volume) => setEditingLayerVolume(layer.id, volume)}
                        label={t('audio.volume', { name })}
                        disabled={!selected}
                      />
                      <span className="w-8 shrink-0 text-right text-[9px] tabular-nums text-mist/50">
                        {formatNumber(Math.round((selected?.volume ?? 0) * 100))}%
                      </span>
                    </div>
                  )
                })}
              </div>
            </section>
            <p className="rounded-xl border border-line/60 px-3 py-2.5 text-[10px] leading-relaxed text-mist/55">
              {t('audio.localStorageFootnote')}
            </p>
          </div>
        )}
      </Modal>

      <AudioLibraryModal open={libraryOpen} onClose={() => setLibraryOpen(false)} />
    </div>
  )
}
