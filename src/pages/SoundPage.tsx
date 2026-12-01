import { useState, type CSSProperties } from 'react'
import {
  AudioLines,
  Building2,
  CloudRain,
  Flame,
  Library,
  Loader2,
  Pause,
  Play,
  SlidersHorizontal,
  Sparkles,
  Trees,
  Volume2,
  Wind,
} from 'lucide-react'
import { useI18n } from '@/i18n'
import { AudioSlider } from '@/components/AudioSlider'
import { AudioLibraryModal } from '@/audio/AudioLibrary'
import {
  AMBIENCE_LAYERS,
  AUDIO_PRESETS,
  CROSSFADE_SECONDS,
  MUSIC_BY_ID,
  MUSIC_CATEGORIES,
  MUSIC_CATEGORY_COLORS,
  MUSIC_TRACKS,
  publicAssetUrl,
  type MusicCategory,
} from '@/audio/catalog'
import { useAudioStore } from '@/audio/store'
import { useMixerSheet } from '@/audio/mixerStore'

const LAYER_ICONS: Record<string, typeof CloudRain> = {
  'ambience-rain': CloudRain,
  'ambience-fire': Flame,
  'ambience-wind': Wind,
  'ambience-forest': Trees,
  'ambience-city': Building2,
  'ambience-space': Sparkles,
}

export default function SoundPage() {
  const { t, formatNumber } = useI18n()
  const [category, setCategory] = useState<MusicCategory>('drama')
  const [libraryOpen, setLibraryOpen] = useState(false)
  const openMixer = useMixerSheet((state) => state.openMixer)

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
  const applyPreset = useAudioStore((state) => state.applyPreset)
  const startAmbience = useAudioStore((state) => state.startAmbience)
  const setAmbienceVolume = useAudioStore((state) => state.setAmbienceVolume)
  const setMasterVolume = useAudioStore((state) => state.setMasterVolume)
  const setMusicVolume = useAudioStore((state) => state.setMusicVolume)
  const setMuted = useAudioStore((state) => state.setMuted)
  const resumeSaved = useAudioStore((state) => state.resumeSaved)
  const dismissSaved = useAudioStore((state) => state.dismissSaved)

  const tracks = MUSIC_TRACKS.filter((track) => track.category === category)
  const currentTrack = musicTrackId ? MUSIC_BY_ID.get(musicTrackId) : undefined
  const activeLayerCount = Object.values(activeAmbience).filter((volume) => volume > 0).length
  const missingCount = Object.values(missing).filter(Boolean).length
  const slotCount = Object.keys(missing).length
  const demoMode = localAssetIds.length === 0 && missingCount > 0 && missingCount >= slotCount
  const showResume = hasSavedMix && musicStatus === 'idle' && activeLayerCount === 0
  const playing = musicStatus === 'playing'
  const loading = Boolean(loadingTrackId) || musicStatus === 'loading'

  return (
    <div className="mx-auto max-w-5xl">
      <div className="mb-4 flex flex-wrap items-end justify-between gap-3 px-1">
        <div>
          <h1 className="mt-1.5 font-display text-[clamp(2rem,5vw,3rem)] text-star">
            {t('sound.title')}
          </h1>
        </div>
        <div className="flex items-center gap-2">
          <button type="button" className="btn btn-secondary btn-sm" onClick={openMixer}>
            <SlidersHorizontal size={12} />
            {t('sound.mixerHeading')}
          </button>
          <button type="button" className="btn btn-secondary btn-sm" onClick={() => setLibraryOpen(true)}>
            <Library size={12} />
            {t('audio.openLibrary')}
          </button>
        </div>
      </div>

      {demoMode && (
        <div className="mb-3 flex flex-wrap items-center gap-2 rounded-xl border border-comic-yellow/20 bg-comic-yellow/[0.05] px-3 py-2.5">
          <span className="chip chip-amber">{t('sound.demo')}</span>
          <p className="min-w-0 flex-1 text-[11px] text-mist/70">{t('sound.demoBanner')}</p>
          <button type="button" className="btn btn-primary btn-sm" onClick={() => setLibraryOpen(true)}>
            {t('audio.openLibrary')}
          </button>
        </div>
      )}

      <section className="panel overflow-hidden p-4 sm:p-5">
        <div className="flex items-center gap-3">
          <div
            className="flex h-14 w-14 shrink-0 items-center justify-center rounded-xl border border-white/10"
            style={{
              background: currentTrack
                ? `linear-gradient(135deg, ${currentTrack.accent}, #121017)`
                : 'linear-gradient(135deg, #2a2440, #121017)',
            }}
          >
            <AudioLines size={22} className={playing ? 'text-ink' : 'text-mist'} />
          </div>

          <div className="min-w-0 flex-1">
            <p className="text-[9px] font-semibold uppercase tracking-[0.12em] text-mist/45">
              {t('sound.nowTitle')}
            </p>
            <div className="flex items-center gap-2">
              <p className="truncate font-display text-2xl text-star">
                {currentTrack?.title ?? t('sound.silent')}
              </p>
              {currentTrack && missing[currentTrack.id] && (
                <span className="chip chip-amber shrink-0">{t('sound.demo')}</span>
              )}
            </div>
            <p className="mt-0.5 truncate text-[10.5px] text-mist/55">
              {activeLayerCount > 0
                ? t('audio.activeLayers', { count: activeLayerCount })
                : t('sound.chooseScore')}
            </p>
          </div>

          <button
            type="button"
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-comic-yellow text-ink disabled:opacity-35"
            onClick={() => {
              if (!currentTrack) {
                document.getElementById('scores')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
                return
              }
              if (missing[currentTrack.id]) {
                setLibraryOpen(true)
                return
              }
              void toggleTrack(currentTrack.id)
            }}
            aria-label={playing ? t('common.pause') : t('common.play')}
          >
            {loading ? (
              <Loader2 size={17} className="animate-spin" />
            ) : playing ? (
              <Pause size={17} fill="currentColor" />
            ) : (
              <Play size={17} fill="currentColor" className="ml-0.5" />
            )}
          </button>
        </div>

        <div className="mt-4 grid gap-3 border-t border-line/60 pt-4 sm:grid-cols-2">
          <div className="flex items-center gap-2">
            <button
              type="button"
              className="icon-btn h-8 w-8 shrink-0"
              onClick={() => setMuted(!muted)}
              aria-label={muted ? t('audio.unmute') : t('audio.mute')}
            >
              <AudioLines size={14} />
            </button>
            <AudioSlider
              value={musicVolume}
              onChange={setMusicVolume}
              label={t('audio.volume', { name: t('audio.music') })}
            />
            <span className="w-8 text-right text-[10px] tabular-nums text-mist/50">
              {formatNumber(Math.round(musicVolume * 100))}%
            </span>
          </div>
          <div className="flex items-center gap-2">
            <Volume2 size={14} className="shrink-0 text-mist/45" />
            <AudioSlider
              value={muted ? 0 : masterVolume}
              onChange={(value) => {
                if (muted) setMuted(false)
                setMasterVolume(value)
              }}
              label={t('audio.masterVolume')}
            />
            <span className="w-8 text-right text-[10px] tabular-nums text-mist/50">
              {formatNumber(Math.round((muted ? 0 : masterVolume) * 100))}%
            </span>
          </div>
        </div>
        <div className="mt-2 flex items-center justify-between text-[9px] text-mist/35">
          <span>{t('sound.crossfadeShort', { seconds: Math.round(CROSSFADE_SECONDS) })}</span>
          <span>
            {demoMode
              ? t('sound.demo')
              : currentTrack && localAssetIds.includes(currentTrack.id)
                ? t('audio.localFile')
                : ''}
          </span>
        </div>
      </section>

      {showResume && (
        <div className="mt-3 flex flex-wrap items-center gap-2 rounded-xl border border-line/60 px-3 py-2.5">
          <p className="min-w-0 flex-1 text-[11px] text-mist/70">
            {t('audio.resumeBody', { name: currentTrack?.title ?? t('audio.presets') })}
          </p>
          <button type="button" className="btn btn-primary btn-sm" onClick={() => void resumeSaved()}>
            {t('audio.resumeAction')}
          </button>
          <button type="button" className="btn btn-ghost btn-sm" onClick={dismissSaved}>
            {t('common.dismiss')}
          </button>
        </div>
      )}

      <section className="mt-5">
        <div className="mb-2 flex items-center justify-between px-1">
          <h2 className="font-display text-xl text-star">{t('sound.ambienceHeading')}</h2>
          <span className="text-[9px] uppercase tracking-[0.1em] text-mist/40">
            {t('audio.activeLayers', { count: activeLayerCount })}
          </span>
        </div>
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
          {AMBIENCE_LAYERS.map((layer) => {
            const Icon = LAYER_ICONS[layer.id] ?? Sparkles
            const volume = ambience[layer.id] ?? 0
            const active = volume > 0
            const isMissing = missing[layer.id]
            const name = t(layer.nameKey as never)
            return (
              <article
                key={layer.id}
                className="ambience-tile p-3"
                data-active={active}
                style={{ '--tile-accent': layer.color } as CSSProperties}
              >
                <img src={publicAssetUrl(layer.image)} alt="" loading="lazy" />
                <div className="relative z-10 flex min-h-[160px] flex-col">
                  <div className="flex items-start justify-between gap-2">
                    <span
                      className="flex h-8 w-8 items-center justify-center rounded-lg"
                      style={{ background: layer.color, color: '#0b0910' }}
                    >
                      <Icon size={15} />
                    </span>
                    {isMissing ? (
                      <button
                        type="button"
                        className="chip chip-amber"
                        onClick={() => setLibraryOpen(true)}
                      >
                        {t('sound.demo')}
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          if (active) setAmbienceVolume(layer.id, 0)
                          else void startAmbience(layer.id, 0.5)
                        }}
                        className={`flex h-8 items-center gap-1.5 rounded-lg px-2 text-[9px] font-semibold ${
                          active ? 'bg-white/15 text-star' : 'bg-black/30 text-paper/80'
                        }`}
                        aria-pressed={active}
                        aria-label={
                          active
                            ? t('sound.stopLayer', { name })
                            : t('sound.startLayer', { name })
                        }
                      >
                        {active ? <Pause size={11} /> : <Play size={11} />}
                        {active ? t('common.on') : t('common.off')}
                      </button>
                    )}
                  </div>

                  <h3 className="mt-auto font-display text-2xl text-paper">{name}</h3>
                  <div className="tile-controls mt-2 flex items-center gap-2">
                    <AudioSlider
                      value={volume}
                      onChange={(next) => setAmbienceVolume(layer.id, next)}
                      label={t('audio.volume', { name })}
                      disabled={isMissing}
                    />
                    <span className="w-7 shrink-0 text-right text-[9px] tabular-nums text-paper/60">
                      {Math.round(volume * 100)}
                    </span>
                  </div>
                </div>
              </article>
            )
          })}
        </div>
      </section>

      <section className="mt-5">
        <div className="mb-2 flex items-end justify-between px-1">
          <h2 className="font-display text-xl text-star">{t('sound.presetHeading')}</h2>
        </div>
        <div className="no-scrollbar -mx-1 flex gap-2 overflow-x-auto px-1 pb-1">
          {AUDIO_PRESETS.map((preset) => {
            const music = MUSIC_BY_ID.get(preset.musicId)
            const active = presetId === preset.id
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() => void applyPreset(preset.id)}
                data-active={active}
                className="preset-cover min-w-[148px] flex-1 px-3 py-2.5 text-left"
                style={{
                  background: `linear-gradient(145deg, ${music?.accent ?? '#8d7bff'}22, #111015 70%)`,
                }}
              >
                <p className="truncate text-[11px] font-semibold text-star">
                  {t(preset.nameKey as never)}
                </p>
                <p className="mt-0.5 truncate text-[9px] text-mist/45">
                  {music?.title}
                </p>
              </button>
            )
          })}
        </div>
      </section>

      <section id="scores" className="panel mt-5 p-4 sm:p-5">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <h2 className="font-display text-xl text-star">{t('sound.musicHeading')}</h2>
          <div className="flex gap-1 overflow-x-auto no-scrollbar">
            {MUSIC_CATEGORIES.map((item) => {
              const active = category === item
              return (
                <button
                  key={item}
                  type="button"
                  onClick={() => setCategory(item)}
                  className={`shrink-0 rounded-full px-2.5 py-1 text-[9px] font-semibold transition-colors ${
                    active ? 'text-ink' : 'text-mist/60 hover:text-star'
                  }`}
                  style={active ? { background: MUSIC_CATEGORY_COLORS[item] } : undefined}
                >
                  {t(`audio.category.${item}` as never)}
                </button>
              )
            })}
          </div>
        </div>

        <div className="mt-3 grid gap-2 sm:grid-cols-2">
          {tracks.map((track) => {
            const active = musicTrackId === track.id
            const trackPlaying = active && playing
            const isMissing = missing[track.id]
            return (
              <div
                key={track.id}
                className="flex items-center gap-3 rounded-xl border border-line/50 px-3 py-2.5"
              >
                <button
                  type="button"
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-ink disabled:opacity-40"
                  style={{ background: track.accent }}
                  onClick={() => {
                    if (isMissing) setLibraryOpen(true)
                    else void toggleTrack(track.id)
                  }}
                  aria-label={
                    trackPlaying
                      ? t('audio.pauseTrack', { name: track.title })
                      : t('audio.playTrack', { name: track.title })
                  }
                >
                  {loadingTrackId === track.id ? (
                    <Loader2 size={14} className="animate-spin" />
                  ) : trackPlaying ? (
                    <Pause size={13} fill="currentColor" />
                  ) : (
                    <Play size={13} fill="currentColor" className="ml-0.5" />
                  )}
                </button>
                <div className="min-w-0 flex-1">
                  <p className="truncate font-display text-lg text-star">{track.title}</p>
                  <p className="truncate text-[9px] uppercase tracking-[0.08em] text-mist/45">
                    {t(`audio.category.${track.category}` as never)}
                    {isMissing ? ` · ${t('sound.demo')}` : ''}
                  </p>
                </div>
                {trackPlaying && (
                  <span className="equalizer" aria-hidden="true">
                    <span />
                    <span />
                    <span />
                  </span>
                )}
              </div>
            )
          })}
        </div>
      </section>

      <AudioLibraryModal open={libraryOpen} onClose={() => setLibraryOpen(false)} />
    </div>
  )
}
