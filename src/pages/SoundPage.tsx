import { useState } from 'react'
import {
  AlertTriangle,
  AudioLines,
  Building2,
  CloudRain,
  Flame,
  Library,
  Loader2,
  Orbit,
  Pause,
  Play,
  SlidersHorizontal,
  Sparkles,
  Trees,
  Volume2,
  VolumeX,
  Wind,
} from 'lucide-react'
import { useI18n } from '@/i18n'
import { PageHeader } from '@/components/PageHeader'
import { AudioSlider } from '@/components/AudioSlider'
import { AudioLibraryModal } from '@/audio/AudioLibrary'
import {
  AMBIENCE_BY_ID,
  AMBIENCE_LAYERS,
  AUDIO_PRESETS,
  CROSSFADE_SECONDS,
  MUSIC_BY_ID,
  MUSIC_CATEGORIES,
  MUSIC_TRACKS,
  type MusicCategory,
} from '@/audio/catalog'
import { useAudioStore } from '@/audio/store'
import { Modal } from '@/components/Modal'

const LAYER_ICONS: Record<string, typeof CloudRain> = {
  'ambience-rain': CloudRain,
  'ambience-fire': Flame,
  'ambience-wind': Wind,
  'ambience-forest': Trees,
  'ambience-city': Building2,
  'ambience-space': Orbit,
}

function categoryKey(category: MusicCategory) {
  return `audio.category.${category}` as const
}

export default function SoundPage() {
  const { t, formatNumber } = useI18n()
  const [category, setCategory] = useState<MusicCategory>('drama')
  const [libraryOpen, setLibraryOpen] = useState(false)
  const [stopOpen, setStopOpen] = useState(false)

  const musicTrackId = useAudioStore((state) => state.musicTrackId)
  const musicStatus = useAudioStore((state) => state.musicStatus)
  const loadingTrackId = useAudioStore((state) => state.loadingTrackId)
  const musicVolume = useAudioStore((state) => state.musicVolume)
  const masterVolume = useAudioStore((state) => state.masterVolume)
  const muted = useAudioStore((state) => state.muted)
  const ambience = useAudioStore((state) => state.ambience)
  const activeAmbience = useAudioStore((state) => state.activeAmbience)
  const missing = useAudioStore((state) => state.missing)
  const localAssetIds = useAudioStore((state) => state.localAssetIds)
  const presetId = useAudioStore((state) => state.presetId)
  const hasSavedMix = useAudioStore((state) => state.hasSavedMix)
  const toggleTrack = useAudioStore((state) => state.toggleTrack)
  const playTrack = useAudioStore((state) => state.playTrack)
  const pauseMusic = useAudioStore((state) => state.pauseMusic)
  const applyPreset = useAudioStore((state) => state.applyPreset)
  const startAmbience = useAudioStore((state) => state.startAmbience)
  const setAmbienceVolume = useAudioStore((state) => state.setAmbienceVolume)
  const setMasterVolume = useAudioStore((state) => state.setMasterVolume)
  const setMusicVolume = useAudioStore((state) => state.setMusicVolume)
  const setMuted = useAudioStore((state) => state.setMuted)
  const stopAll = useAudioStore((state) => state.stopAll)
  const resumeSaved = useAudioStore((state) => state.resumeSaved)
  const dismissSaved = useAudioStore((state) => state.dismissSaved)

  const tracks = MUSIC_TRACKS.filter((track) => track.category === category)
  const currentTrack = musicTrackId ? MUSIC_BY_ID.get(musicTrackId) : undefined
  const activeLayerCount = Object.values(activeAmbience).filter((volume) => volume > 0).length
  const missingCount = Object.values(missing).filter(Boolean).length
  const localCount = localAssetIds.length
  const showResume = hasSavedMix && musicStatus === 'idle' && activeLayerCount === 0

  return (
    <div>
      <PageHeader
        eyebrow={t('brand.name')}
        title={t('sound.title')}
        description={t('sound.subtitle')}
        actions={
          <>
            <button type="button" className="btn btn-secondary" onClick={() => setLibraryOpen(true)}>
              <Library size={14} />
              {t('audio.openLibrary')}
            </button>
            <button
              type="button"
              className="btn btn-ghost"
              onClick={() => setStopOpen(true)}
              disabled={!musicTrackId && activeLayerCount === 0}
            >
              <VolumeX size={14} />
              {t('audio.stopAll')}
            </button>
          </>
        }
      />

      {showResume && (
        <div className="panel mb-5 flex flex-wrap items-center gap-4 rounded-2xl border-cyan-300/20 p-4 sm:p-5">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-cyan-200/25 bg-cyan-300/10 text-cyan-100">
            <AudioLines size={18} />
          </span>
          <div className="min-w-0 flex-1">
            <p className="font-display text-sm text-star">{t('audio.resumeTitle')}</p>
            <p className="mt-0.5 text-[12px] text-mist/75">
              {t('audio.resumeBody', {
                name: currentTrack?.title ?? t('audio.presets'),
              })}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button type="button" className="btn btn-primary btn-sm" onClick={() => void resumeSaved()}>
              <Play size={12} />
              {t('audio.resumeAction')}
            </button>
            <button type="button" className="btn btn-ghost btn-sm" onClick={dismissSaved}>
              {t('common.dismiss')}
            </button>
          </div>
        </div>
      )}

      {missingCount > 0 && (
        <div className="mb-5 flex flex-wrap items-center gap-3 rounded-2xl border border-amber-200/15 bg-amber-200/[0.055] px-4 py-3 text-[12px] text-amber-100/85">
          <AlertTriangle size={14} className="shrink-0" />
          <span className="min-w-0 flex-1">
            {t('audio.missingBanner', { count: missingCount })}
            {localCount > 0 ? ` · ${t('audio.libraryTitle')}: ${localCount}` : ''}
          </span>
          <button type="button" className="btn btn-secondary btn-sm" onClick={() => setLibraryOpen(true)}>
            {t('audio.openLibrary')}
          </button>
        </div>
      )}

      <section className="mb-7">
        <div className="mb-4 flex items-end justify-between gap-4">
          <div>
            <p className="eyebrow eyebrow-cyan">{t('audio.presets')}</p>
            <h2 className="mt-2 font-display text-xl text-star">{t('sound.presetHeading')}</h2>
            <p className="mt-1 text-[12.5px] text-mist/70">{t('sound.presetIntro')}</p>
          </div>
        </div>

        <div className="no-scrollbar -mx-1 flex snap-x gap-3 overflow-x-auto px-1 pb-1">
          {AUDIO_PRESETS.map((preset, index) => {
            const music = MUSIC_BY_ID.get(preset.musicId)
            const active = presetId === preset.id
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() => void applyPreset(preset.id)}
                className={`panel panel-interactive group relative min-h-[168px] w-[244px] shrink-0 snap-start overflow-hidden rounded-2xl p-4 text-left ${
                  active ? '!border-cyan-200/40 !bg-cyan-300/[0.07]' : ''
                }`}
              >
                <div
                  className="pointer-events-none absolute inset-0 opacity-70"
                  style={{
                    background: `radial-gradient(ellipse at 90% 0%, ${music?.accent ?? '#9a7dff'}30, transparent 60%)`,
                  }}
                />
                <div className="relative flex h-full flex-col">
                  <div className="flex items-center justify-between">
                    <span className="font-display text-[10px] tracking-[0.24em] text-mist/50">
                      {String(index + 1).padStart(2, '0')}
                    </span>
                    <span
                      className={`flex h-7 w-7 items-center justify-center rounded-full border transition-colors ${
                        active
                          ? 'border-cyan-200/50 bg-cyan-200/15 text-cyan-100'
                          : 'border-line text-mist/60 group-hover:text-cyan-100'
                      }`}
                    >
                      {active ? <Sparkles size={12} /> : <Play size={11} fill="currentColor" />}
                    </span>
                  </div>
                  <h3 className="mt-4 font-display text-[15px] leading-tight text-star">
                    {t(preset.nameKey as never)}
                  </h3>
                  <p className="mt-1 line-clamp-2 text-[11px] leading-relaxed text-mist/65">
                    {t(preset.descriptionKey as never)}
                  </p>
                  <div className="mt-auto flex items-center gap-1.5 pt-3 text-[9px] uppercase tracking-[0.14em] text-mist/45">
                    <AudioLines size={10} />
                    <span className="truncate">{music?.title}</span>
                    <span>·</span>
                    <span>{t('sound.layerCount', { count: preset.ambience.length })}</span>
                  </div>
                </div>
              </button>
            )
          })}
        </div>
      </section>

      <div className="grid gap-5 xl:grid-cols-[1.5fr_1fr]">
        <section className="panel overflow-hidden rounded-[26px] p-5 sm:p-6">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <p className="eyebrow eyebrow-cyan">{t('audio.music')}</p>
              <h2 className="mt-2 font-display text-xl text-star">{t('sound.musicHeading')}</h2>
              <p className="mt-1 text-[12.5px] text-mist/70">{t('sound.musicIntro')}</p>
            </div>
            {musicTrackId && (
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={() => (musicStatus === 'playing' ? pauseMusic() : void playTrack(musicTrackId))}
              >
                {musicStatus === 'playing' ? <Pause size={12} /> : <Play size={12} />}
                {musicStatus === 'playing' ? t('common.pause') : t('common.resume')}
              </button>
            )}
          </div>

          <div className="mt-5 flex gap-1.5 overflow-x-auto pb-1 no-scrollbar">
            {MUSIC_CATEGORIES.map((item) => (
              <button
                key={item}
                type="button"
                onClick={() => setCategory(item)}
                className={`shrink-0 rounded-full border px-3 py-1.5 text-[10.5px] font-semibold uppercase tracking-[0.12em] transition-colors ${
                  category === item
                    ? 'border-violet-300/40 bg-violet-400/15 text-star'
                    : 'border-line bg-white/[0.02] text-mist/70 hover:border-violet-300/25 hover:text-star'
                }`}
              >
                {t(categoryKey(item) as never)}
              </button>
            ))}
          </div>

          <p className="mt-3 text-[11.5px] text-mist/55">
            {t(`audio.category.${category}.desc` as never)}
          </p>

          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            {tracks.map((track) => {
              const active = musicTrackId === track.id
              const playing = active && musicStatus === 'playing'
              const loading = loadingTrackId === track.id || (active && musicStatus === 'loading')
              const isMissing = missing[track.id]
              return (
                <article
                  key={track.id}
                  className={`relative overflow-hidden rounded-2xl border p-4 transition-colors ${
                    active
                      ? 'border-violet-300/35 bg-violet-400/[0.09]'
                      : 'border-line/80 bg-white/[0.022] hover:border-violet-300/20'
                  }`}
                >
                  <div
                    className="pointer-events-none absolute inset-x-0 top-0 h-20 opacity-50"
                    style={{
                      background: `radial-gradient(ellipse at 20% 0%, ${track.accent}30, transparent 70%)`,
                    }}
                  />
                  <div className="relative flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-[9px] uppercase tracking-[0.18em] text-mist/55">
                        {t(categoryKey(track.category) as never)}
                      </p>
                      <h3 className="mt-1.5 truncate font-display text-[16px] text-star">{track.title}</h3>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        if (isMissing) setLibraryOpen(true)
                        else void toggleTrack(track.id)
                      }}
                      className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full border transition-all ${
                        active
                          ? 'border-violet-200/45 bg-violet-400/20 text-star shadow-[0_0_24px_rgba(154,125,255,0.25)]'
                          : 'border-line bg-white/[0.04] text-mist hover:border-violet-300/40 hover:text-star'
                      }`}
                      aria-label={
                        playing ? t('audio.pauseTrack', { name: track.title }) : t('audio.playTrack', { name: track.title })
                      }
                    >
                      {loading ? (
                        <Loader2 size={15} className="animate-spin" />
                      ) : playing ? (
                        <Pause size={14} fill="currentColor" />
                      ) : (
                        <Play size={14} fill="currentColor" className="ml-0.5" />
                      )}
                    </button>
                  </div>

                  <div className="relative mt-4 flex h-8 items-end gap-[3px] overflow-hidden" aria-hidden="true">
                    {Array.from({ length: 32 }, (_, index) => {
                      const height = 20 + Math.round(Math.abs(Math.sin((index + 1) * 1.7)) * 70)
                      return (
                        <span
                          key={index}
                          className={`w-full rounded-full transition-opacity ${
                            active ? 'opacity-80' : 'opacity-25'
                          }`}
                          style={{
                            height: `${height}%`,
                            background: `linear-gradient(180deg, ${track.accent}, rgba(255,255,255,0.08))`,
                          }}
                        />
                      )
                    })}
                  </div>

                  <div className="relative mt-3 flex items-center justify-between gap-2">
                    {isMissing ? (
                      <button
                        type="button"
                        className="chip chip-amber gap-1 hover:border-amber-200/50"
                        onClick={() => setLibraryOpen(true)}
                      >
                        <AlertTriangle size={10} />
                        {t('audio.trackMissing')}
                      </button>
                    ) : (
                      <span className="chip !py-0.5 !text-[9px]">
                        {localAssetIds.includes(track.id) ? t('audio.localFile') : t('audio.bundledFile')}
                      </span>
                    )}
                    <span className="text-[9px] uppercase tracking-[0.16em] text-dim">LOOP</span>
                  </div>
                </article>
              )
            })}
          </div>
        </section>

        <section className="panel overflow-hidden rounded-[26px] p-5 sm:p-6">
          <p className="eyebrow eyebrow-cyan">{t('audio.layers')}</p>
          <h2 className="mt-2 font-display text-xl text-star">{t('sound.ambienceHeading')}</h2>
          <p className="mt-1 text-[12.5px] text-mist/70">{t('sound.ambienceIntro')}</p>

          <div className="mt-5 space-y-2">
            {AMBIENCE_LAYERS.map((layer) => {
              const Icon = LAYER_ICONS[layer.id] ?? Sparkles
              const volume = ambience[layer.id] ?? 0
              const active = volume > 0
              const isMissing = missing[layer.id]
              const layerName = t(layer.nameKey as never)
              return (
                <div
                  key={layer.id}
                  className={`rounded-xl border px-3 py-3 transition-colors ${
                    active ? 'border-cyan-200/25 bg-cyan-200/[0.055]' : 'border-line/70 bg-white/[0.018]'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      onClick={() => {
                        if (isMissing) setLibraryOpen(true)
                        else if (active) setAmbienceVolume(layer.id, 0)
                        else void startAmbience(layer.id, 0.5)
                      }}
                      className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border transition-colors ${
                        active
                          ? 'border-cyan-200/40 bg-cyan-300/15 text-cyan-100'
                          : 'border-line bg-white/[0.03] text-mist/70 hover:text-star'
                      }`}
                      aria-label={
                        active
                          ? t('sound.stopLayer', { name: layerName })
                          : t('sound.startLayer', { name: layerName })
                      }
                      aria-pressed={active}
                    >
                      <Icon size={15} strokeWidth={1.8} />
                    </button>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <p className="truncate text-[12.5px] font-medium text-star">{layerName}</p>
                        <span className="text-[10px] tabular-nums text-mist/60">
                          {Math.round(volume * 100)}%
                        </span>
                      </div>
                      <p className="truncate text-[10.5px] text-mist/50">
                        {t(layer.descriptionKey as never)}
                      </p>
                    </div>
                  </div>

                  <div className="mt-2 flex items-center gap-2 pl-12">
                    <AudioSlider
                      value={volume}
                      onChange={(next) => setAmbienceVolume(layer.id, next)}
                      label={t('audio.volume', { name: layerName })}
                      disabled={isMissing}
                    />
                  </div>
                  {isMissing && (
                    <div className="mt-1 pl-12">
                      <button
                        type="button"
                        className="text-[10px] font-medium text-amber-200/80 underline-offset-4 hover:underline"
                        onClick={() => setLibraryOpen(true)}
                      >
                        {t('audio.trackMissingHint')}
                      </button>
                    </div>
                  )}
                </div>
              )
            })}
          </div>
        </section>
      </div>

      <section className="panel mt-5 rounded-[26px] p-5 sm:p-6">
        <div className="grid gap-6 lg:grid-cols-[1.2fr_1fr]">
          <div>
            <div className="flex items-center gap-2">
              <SlidersHorizontal size={14} className="text-cyan-200" />
              <p className="eyebrow eyebrow-cyan">{t('audio.masterVolume')}</p>
            </div>
            <div className="mt-3 flex items-center gap-3">
              <button
                type="button"
                className="icon-btn h-9 w-9 shrink-0"
                onClick={() => setMuted(!muted)}
                aria-label={muted ? t('audio.unmute') : t('audio.mute')}
              >
                {muted || masterVolume === 0 ? <VolumeX size={16} /> : <Volume2 size={16} />}
              </button>
              <AudioSlider
                value={muted ? 0 : masterVolume}
                onChange={(value) => {
                  if (muted) setMuted(false)
                  setMasterVolume(value)
                }}
                label={t('audio.masterVolume')}
              />
              <span className="w-10 shrink-0 text-right text-[11px] tabular-nums text-mist/60">
                {formatNumber(Math.round((muted ? 0 : masterVolume) * 100))}%
              </span>
            </div>

            <div className="mt-4 flex items-center gap-3">
              <AudioLines size={16} className="shrink-0 text-mist/60" />
              <AudioSlider
                value={musicVolume}
                onChange={setMusicVolume}
                label={t('audio.volume', { name: t('audio.music') })}
              />
              <span className="w-10 shrink-0 text-right text-[11px] tabular-nums text-mist/60">
                {formatNumber(Math.round(musicVolume * 100))}%
              </span>
            </div>

            <p className="mt-3 text-[10.5px] text-mist/50">
              {t('sound.crossfadeHint', { seconds: Math.round(CROSSFADE_SECONDS) })}
            </p>
          </div>

          <div className="rounded-2xl border border-line/70 bg-white/[0.02] p-4">
            <p className="eyebrow">{t('sound.nowTitle')}</p>
            <p className="mt-2 font-display text-[17px] text-star">
              {currentTrack?.title ?? t('sound.silent')}
            </p>
            <p className="mt-1 text-[11.5px] text-mist/65">
              {activeLayerCount > 0
                ? t('audio.activeLayers', { count: activeLayerCount })
                : t('audio.noLayers')}
            </p>
            <div className="mt-3 flex flex-wrap gap-1.5">
              {Object.entries(activeAmbience)
                .filter(([, volume]) => volume > 0)
                .map(([id, volume]) => {
                  const layer = AMBIENCE_BY_ID.get(id)
                  return (
                    <span key={id} className="chip chip-cyan !py-0.5 !text-[9px]">
                      {layer ? t(layer.nameKey as never) : id} {Math.round(volume * 100)}%
                    </span>
                  )
                })}
            </div>
            <div className="mt-4 flex items-center gap-2">
              {currentTrack && (
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => (musicStatus === 'playing' ? pauseMusic() : void playTrack(currentTrack.id))}
                >
                  {musicStatus === 'playing' ? <Pause size={11} /> : <Play size={11} />}
                  {musicStatus === 'playing' ? t('common.pause') : t('common.resume')}
                </button>
              )}
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => setLibraryOpen(true)}>
                <Library size={12} />
                {t('audio.openLibrary')}
              </button>
            </div>
          </div>
        </div>
      </section>

      <p className="mt-5 text-center text-[10.5px] leading-relaxed text-mist/40">
        {t('sound.footerNote')}
      </p>

      <AudioLibraryModal open={libraryOpen} onClose={() => setLibraryOpen(false)} />

      <Modal
        open={stopOpen}
        onClose={() => setStopOpen(false)}
        title={t('audio.stopAll')}
        description={t('sound.footerNote')}
        size="sm"
        footer={
          <>
            <button type="button" className="btn btn-ghost" onClick={() => setStopOpen(false)}>
              {t('common.cancel')}
            </button>
            <button
              type="button"
              className="btn btn-danger"
              onClick={() => {
                stopAll()
                setStopOpen(false)
              }}
            >
              {t('common.stop')}
            </button>
          </>
        }
      >
        <p className="text-[13px] text-mist/80">{t('sound.mixerIntro')}</p>
      </Modal>
    </div>
  )
}
