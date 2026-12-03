import { useMemo, useState } from 'react'
import {
  AudioLines,
  Check,
  ChevronRight,
  Library,
  Loader2,
  Music2,
  Pause,
  Pencil,
  Play,
  Plus,
  RotateCcw,
  SlidersHorizontal,
  Volume2,
  VolumeX,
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
  CROSSFADE_SECONDS,
  MUSIC_BY_ID,
  MUSIC_TRACKS,
  publicAssetUrl,
  type AudioPreset,
} from '@/audio/catalog'
import { useAudioStore } from '@/audio/store'
import { useMixerSheet } from '@/audio/mixerStore'
import { listAudioPresets } from '@/audio/presetMix'
import { notify } from '@/store/toast'

function trackLabel(id: string | null, localTracks: Array<{ trackId: string; name: string }>): string | null {
  if (!id) return null
  return MUSIC_BY_ID.get(id)?.title ?? localTracks.find((track) => track.trackId === id)?.name ?? null
}

function newPresetId(): string {
  return `custom-${crypto.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(36).slice(2)}`}`
}

export default function SoundPage() {
  const { t, formatNumber } = useI18n()
  const [libraryOpen, setLibraryOpen] = useState(false)
  const [editingPreset, setEditingPreset] = useState<AudioPreset | null>(null)
  const [isCreatingPreset, setIsCreatingPreset] = useState(false)
  const openMixer = useMixerSheet((state) => state.openMixer)

  const musicTrackId = useAudioStore((state) => state.musicTrackId)
  const musicStatus = useAudioStore((state) => state.musicStatus)
  const loadingTrackId = useAudioStore((state) => state.loadingTrackId)
  const masterVolume = useAudioStore((state) => state.masterVolume)
  const muted = useAudioStore((state) => state.muted)
  const activeAmbience = useAudioStore((state) => state.activeAmbience)
  const presetId = useAudioStore((state) => state.presetId)
  const localTracks = useAudioStore((state) => state.localTracks)
  const customPresets = useAudioStore((state) => state.customPresets)
  const presetOverrides = useAudioStore((state) => state.presetOverrides)
  const toggleTrack = useAudioStore((state) => state.toggleTrack)
  const applyPreset = useAudioStore((state) => state.applyPreset)
  const setMuted = useAudioStore((state) => state.setMuted)
  const savePreset = useAudioStore((state) => state.savePreset)
  const removePreset = useAudioStore((state) => state.removePreset)
  const resetPreset = useAudioStore((state) => state.resetPreset)

  const presets = useMemo(() => listAudioPresets(customPresets, presetOverrides), [customPresets, presetOverrides])
  const activeLayers = Object.entries(activeAmbience).filter(([, volume]) => volume > 0.01)
  const currentTrackName = trackLabel(musicTrackId, localTracks)
  const playing = musicStatus === 'playing'
  const loading = musicStatus === 'loading' || Boolean(loadingTrackId)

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
    setEditingPreset((current) => current ? { ...current, ...update } : current)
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
    setEditingPreset((current) => current
      ? {
          ...current,
          ambience: current.ambience.map((layer) => layer.id === id ? { ...layer, volume } : layer),
        }
      : current)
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
      <header className="mb-4 flex flex-wrap items-end justify-between gap-3 px-1 sm:mb-5">
        <div className="min-w-0">
          <h1 className="mt-1 font-display text-[clamp(2rem,5vw,3rem)] leading-none text-star">
            {t('sound.title')}
          </h1>
          <p className="mt-1.5 max-w-xl text-[11px] leading-relaxed text-mist/55">{t('sound.subtitle')}</p>
        </div>
        <div className="flex items-center gap-2">
          <button type="button" className="btn btn-secondary btn-sm" onClick={() => setLibraryOpen(true)}>
            <Library size={13} />
            <span className="hidden sm:inline">{t('audio.libraryTitle')}</span>
            <span className="sm:hidden">{t('audio.myTracks')}</span>
          </button>
          <button type="button" className="btn btn-secondary btn-sm" onClick={openMixer}>
            <SlidersHorizontal size={13} />
            <span className="hidden sm:inline">{t('sound.mixerHeading')}</span>
            <span className="sm:hidden">{t('audio.adjust')}</span>
          </button>
        </div>
      </header>

      <section className="sound-now panel mb-5 flex flex-wrap items-center gap-3 p-3.5 sm:p-4" aria-label={t('sound.nowTitle')}>
        <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-white/10 bg-[linear-gradient(145deg,#8d7bff44,#111015)] text-comic-yellow">
          {loading ? <Loader2 size={19} className="animate-spin" /> : <AudioLines size={19} />}
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-[9px] font-semibold uppercase tracking-[0.14em] text-mist/45">{t('sound.nowTitle')}</p>
          <p className="truncate font-display text-xl leading-tight text-star">
            {currentTrackName ?? t('sound.choosePreset')}
          </p>
          <div className="mt-1 flex min-w-0 flex-wrap items-center gap-1.5">
            {activeLayers.length > 0 ? activeLayers.slice(0, 3).map(([id]) => {
              const layer = AMBIENCE_BY_ID.get(id)
              return layer ? <span key={id} className="chip !py-0.5 !text-[9px]">{t(layer.nameKey as never)}</span> : null
            }) : <span className="text-[10px] text-mist/50">{t('sound.noActiveLayers')}</span>}
            {activeLayers.length > 3 && <span className="text-[9px] text-mist/45">+{activeLayers.length - 3}</span>}
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-1.5">
          <button
            type="button"
            className="icon-btn h-10 w-10"
            onClick={() => setMuted(!muted)}
            aria-label={muted ? t('audio.unmute') : t('audio.mute')}
          >
            {muted || masterVolume === 0 ? <VolumeX size={16} /> : <Volume2 size={16} />}
          </button>
          {musicTrackId && (
            <button
              type="button"
              className="flex h-11 w-11 items-center justify-center rounded-full bg-comic-yellow text-ink disabled:opacity-50"
              onClick={() => void toggleTrack(musicTrackId)}
              aria-label={playing ? t('common.pause') : t('common.play')}
              disabled={loading}
            >
              {loading ? <Loader2 size={17} className="animate-spin" /> : playing ? <Pause size={17} fill="currentColor" /> : <Play size={17} fill="currentColor" />}
            </button>
          )}
        </div>
      </section>

      <section>
        <div className="mb-3 flex flex-wrap items-end justify-between gap-2 px-1">
          <div>
            <h2 className="font-display text-2xl text-star">{t('sound.presetHeading')}</h2>
            <p className="mt-0.5 text-[11px] text-mist/55">{t('sound.presetIntro')}</p>
          </div>
          <span className="text-[9px] uppercase tracking-[0.12em] text-mist/40">
            {t('audio.tapToChange')}
          </span>
        </div>

        <div className="sound-preset-grid">
          {presets.map((preset) => {
            const musicName = trackLabel(preset.musicId, localTracks)
            const active = presetId === preset.id
            const layerNames = preset.ambience
              .map((layer) => AMBIENCE_BY_ID.get(layer.id))
              .filter((layer): layer is NonNullable<typeof layer> => Boolean(layer))
              .map((layer) => t(layer.nameKey as never))
              .join(' · ')
            const custom = !AUDIO_PRESETS.some((candidate) => candidate.id === preset.id)
            return (
              <article
                key={preset.id}
                className={`sound-preset-card ${active ? 'is-active' : ''}`}
                data-active={active}
              >
                <button
                  type="button"
                  className="sound-preset-select"
                  onClick={() => void applyPreset(preset.id)}
                  aria-pressed={active}
                >
                  <img src={getPresetImage(preset)} alt="" loading="lazy" />
                  <span className="sound-preset-shade" />
                  <span className="sound-preset-copy">
                    <span className="sound-preset-meta">
                      <span>{custom ? t('audio.myPreset') : t('audio.preset')}</span>
                      {active && <span className="sound-preset-active"><Check size={11} />{t('common.active')}</span>}
                    </span>
                    <span className="sound-preset-name">{preset.name}</span>
                    <span className="sound-preset-description">{preset.description || layerNames || t('sound.customMix')}</span>
                    <span className="sound-preset-sound">
                      <Music2 size={12} />
                      <span className="truncate">{musicName ?? t('sound.noMusic')}</span>
                    </span>
                    <span className="sound-preset-play">
                      {active && playing ? <Pause size={13} fill="currentColor" /> : <Play size={13} fill="currentColor" />}
                      {active && playing ? t('sound.playing') : t('audio.startPreset')}
                    </span>
                  </span>
                </button>
                <button
                  type="button"
                  className="sound-preset-edit icon-btn"
                  onClick={() => openEditPreset(preset)}
                  aria-label={t('audio.editPreset', { name: preset.name })}
                  title={t('audio.editPreset', { name: preset.name })}
                >
                  <Pencil size={14} />
                </button>
              </article>
            )
          })}
          <button type="button" className="sound-preset-create" onClick={openCreatePreset}>
            <span className="sound-preset-create-icon"><Plus size={19} /></span>
            <span className="font-display text-xl text-star">{t('audio.createPreset')}</span>
            <span className="max-w-56 text-center text-[11px] leading-relaxed text-mist/55">{t('audio.createPresetHint')}</span>
          </button>
        </div>
      </section>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-2 px-1 text-[10px] text-mist/40">
        <span>{t('sound.crossfadeHint', { seconds: Math.round(CROSSFADE_SECONDS) })}</span>
        <button type="button" className="text-mist/55 underline decoration-line underline-offset-2 hover:text-star" onClick={() => setLibraryOpen(true)}>
          {t('audio.addMusicToPresets')} <ChevronRight className="inline" size={11} />
        </button>
      </div>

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
                <X size={13} />{t('audio.deletePreset')}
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
                <RotateCcw size={13} />{t('audio.resetPreset')}
              </button>
            )}
            <button type="button" className="btn btn-secondary" onClick={() => setEditingPreset(null)}>{t('common.cancel')}</button>
            <button type="button" className="btn btn-primary" onClick={commitPreset} disabled={!editingPreset?.name.trim()}>
              <Check size={13} />{t('common.save')}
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
                  maxLength={40}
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
                  <Plus className="mr-1 inline" size={12} />{t('audio.addTrack')}
                </button>
              </div>
              <select
                className="field field-select"
                value={editingPreset.musicId ?? ''}
                onChange={(event) => updateEditingPreset({ musicId: event.target.value || null })}
              >
                <option value="">{t('sound.noMusic')}</option>
                <optgroup label={t('audio.includedTracks')}>
                  {MUSIC_TRACKS.map((track) => <option key={track.id} value={track.id}>{track.title}</option>)}
                </optgroup>
                {localTracks.length > 0 && (
                  <optgroup label={t('audio.personalTracks')}>
                    {localTracks.map((track) => <option key={track.trackId} value={track.trackId}>{track.name}</option>)}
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
