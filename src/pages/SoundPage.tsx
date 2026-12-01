import { useState, type CSSProperties } from 'react'
import {
  AlertTriangle,
  AudioLines,
  Building2,
  CloudRain,
  Flame,
  Layers,
  Library,
  Loader2,
  Pause,
  Play,
  SlidersHorizontal,
  Sparkles,
  Trees,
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
  const ambience = useAudioStore((state) => state.ambience)
  const activeAmbience = useAudioStore((state) => state.activeAmbience)
  const missing = useAudioStore((state) => state.missing)
  const localAssetIds = useAudioStore((state) => state.localAssetIds)
  const presetId = useAudioStore((state) => state.presetId)
  const hasSavedMix = useAudioStore((state) => state.hasSavedMix)
  const toggleTrack = useAudioStore((state) => state.toggleTrack)
  const playTrack = useAudioStore((state) => state.playTrack)
  const applyPreset = useAudioStore((state) => state.applyPreset)
  const startAmbience = useAudioStore((state) => state.startAmbience)
  const setAmbienceVolume = useAudioStore((state) => state.setAmbienceVolume)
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
      <section className="panel relative overflow-hidden rounded-2xl p-5 sm:p-7">
        <div className="comic-burst right-[-8rem] top-[-12rem] opacity-[0.09]" />
        <div className="absolute inset-x-0 top-0 h-1 comic-panel-strip" />
        <div className="absolute -right-16 top-1/2 hidden h-64 w-64 -translate-y-1/2 rotate-6 rounded-2xl border-2 border-line/70 halftone md:block" />
        <div className="relative flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
          <div className="max-w-2xl">
            <span className="comic-kicker">
              <AudioLines size={11} />
              {t('audio.music')} · ISSUE 01
            </span>
            <h1 className="mt-4 font-display text-[clamp(2.7rem,8vw,5.2rem)] leading-[0.82] text-star">
              THE PAGE HAS A<br />
              <span className="text-comic-yellow">SOUNDTRACK.</span>
            </h1>
            <p className="mt-4 max-w-lg text-[13px] leading-relaxed text-mist/85">
              {t('sound.subtitle')}
            </p>
            <div className="mt-5 flex flex-wrap items-center gap-2">
              <button type="button" className="btn btn-primary" onClick={openMixer}>
                <SlidersHorizontal size={14} />
                {t('sound.mixerHeading')}
              </button>
              <button type="button" className="btn btn-secondary" onClick={() => setLibraryOpen(true)}>
                <Library size={14} />
                {t('audio.openLibrary')}
              </button>
              <span className="chip chip-amber">
                <Layers size={10} />
                {t('audio.activeLayers', { count: activeLayerCount })}
              </span>
            </div>
          </div>

          <div className="grid shrink-0 grid-cols-3 gap-2 md:w-[270px]">
            {[
              { label: t('audio.music'), value: '6' },
              { label: t('audio.ambience'), value: '6' },
              { label: t('audio.crossfade'), value: `${Math.round(CROSSFADE_SECONDS)}s` },
            ].map((stat) => (
              <div key={stat.label} className="border-2 border-line/70 bg-ink/60 px-2 py-2 text-center">
                <p className="font-display text-2xl text-comic-yellow">{stat.value}</p>
                <p className="mt-0.5 text-[7.5px] font-extrabold uppercase tracking-[0.1em] text-mist/60">
                  {stat.label}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {showResume && (
        <div className="mt-4 flex flex-wrap items-center gap-3 border-2 border-comic-yellow/60 bg-comic-yellow/[0.07] p-3">
          <span className="comic-kicker shrink-0">{t('audio.resumeTitle')}</span>
          <p className="min-w-0 flex-1 text-[11.5px] text-mist/80">
            {t('audio.resumeBody', { name: currentTrack?.title ?? t('audio.presets') })}
          </p>
          <div className="flex items-center gap-1.5">
            <button type="button" className="btn btn-primary btn-sm" onClick={() => void resumeSaved()}>
              <Play size={11} />
              {t('audio.resumeAction')}
            </button>
            <button type="button" className="btn btn-ghost btn-sm" onClick={dismissSaved}>
              {t('common.dismiss')}
            </button>
          </div>
        </div>
      )}

      {missingCount > 0 && (
        <div className="mt-4 flex flex-wrap items-center gap-2.5 border-2 border-line/70 bg-abyss px-3 py-2.5">
          <AlertTriangle size={14} className="shrink-0 text-comic-yellow" />
          <p className="min-w-0 flex-1 text-[11px] leading-relaxed text-mist/75">
            {t('audio.missingBanner', { count: missingCount })}
            {localCount > 0 ? ` · ${t('audio.libraryTitle')}: ${localCount}` : ''}
          </p>
          <button type="button" className="btn btn-secondary btn-sm" onClick={() => setLibraryOpen(true)}>
            {t('audio.openLibrary')}
          </button>
        </div>
      )}

      <section className="mt-7">
        <div className="mb-3 flex items-end justify-between gap-3">
          <div>
            <p className="eyebrow eyebrow-cyan">MIX TAPES</p>
            <h2 className="mt-1.5 font-display text-3xl text-star">{t('sound.presetHeading')}</h2>
          </div>
          <p className="hidden max-w-xs text-right text-[10.5px] leading-relaxed text-mist/55 sm:block">
            {t('sound.presetIntro')}
          </p>
        </div>

        <div className="no-scrollbar -mx-3 flex snap-x gap-3 overflow-x-auto px-3 pb-2 sm:mx-0 sm:px-0 lg:mx-0 lg:grid lg:grid-cols-3 lg:overflow-visible lg:px-0">
          {AUDIO_PRESETS.map((preset, index) => {
            const music = MUSIC_BY_ID.get(preset.musicId)
            const active = presetId === preset.id
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() => void applyPreset(preset.id)}
                data-active={active}
                className="preset-cover min-h-[154px] w-[210px] shrink-0 snap-start p-3 text-left lg:w-auto"
                style={{
                  background: `linear-gradient(145deg, ${music?.accent ?? '#8d7bff'}33, #0d0c12 68%)`,
                }}
              >
                <div className="flex items-center justify-between">
                  <span className="font-display text-[11px] tracking-[0.12em] text-mist/55">
                    MIX {String(index + 1).padStart(2, '0')}
                  </span>
                  <span
                    className="flex h-6 w-6 items-center justify-center rounded-full border-2 border-ink"
                    style={{ background: music?.accent ?? '#ffcd4a', color: '#0b0910' }}
                  >
                    {active ? <Sparkles size={11} /> : <Play size={10} fill="currentColor" />}
                  </span>
                </div>
                <h3 className="mt-3 font-display text-[20px] leading-none text-star">
                  {t(preset.nameKey as never)}
                </h3>
                <p className="mt-1.5 line-clamp-2 text-[10px] leading-relaxed text-mist/60">
                  {t(preset.descriptionKey as never)}
                </p>
                <p className="mt-3 truncate text-[8px] font-extrabold uppercase tracking-[0.1em] text-mist/40">
                  {music?.title} · {t('sound.layerCount', { count: preset.ambience.length })}
                </p>
              </button>
            )
          })}
        </div>
      </section>

      <section className="mt-7">
        <div className="mb-3 flex items-end justify-between gap-3">
          <div>
            <p className="eyebrow eyebrow-cyan">AMBIENT LAYERS</p>
            <h2 className="mt-1.5 font-display text-3xl text-star">{t('sound.ambienceHeading')}</h2>
          </div>
          <p className="hidden max-w-xs text-right text-[10.5px] leading-relaxed text-mist/55 sm:block">
            {t('sound.ambienceIntro')}
          </p>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {AMBIENCE_LAYERS.map((layer, index) => {
            const Icon = LAYER_ICONS[layer.id] ?? Sparkles
            const volume = ambience[layer.id] ?? 0
            const active = volume > 0
            const isMissing = missing[layer.id]
            const name = t(layer.nameKey as never)
            return (
              <article
                key={layer.id}
                className="ambience-tile p-3.5"
                data-active={active}
                style={{ '--tile-accent': layer.color } as CSSProperties}
              >
                <img src={publicAssetUrl(layer.image)} alt="" loading="lazy" />
                <div className="relative z-10 flex h-full min-h-[180px] flex-col">
                  <div className="flex items-start justify-between gap-2">
                    <span
                      className="flex h-9 w-9 items-center justify-center rounded-md border-2 border-ink"
                      style={{ background: layer.color, color: '#0b0910' }}
                    >
                      <Icon size={17} strokeWidth={2.2} />
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        if (isMissing) setLibraryOpen(true)
                        else if (active) setAmbienceVolume(layer.id, 0)
                        else void startAmbience(layer.id, 0.5)
                      }}
                      className={`flex h-9 items-center gap-1.5 rounded-md border-2 px-2.5 text-[9px] font-extrabold uppercase tracking-[0.06em] ${
                        active
                          ? 'border-ink bg-comic-yellow text-ink'
                          : 'border-paper/45 bg-ink/35 text-paper backdrop-blur-sm'
                      }`}
                      aria-label={
                        active
                          ? t('sound.stopLayer', { name })
                          : t('sound.startLayer', { name })
                      }
                      aria-pressed={active}
                    >
                      {active ? <Pause size={11} fill="currentColor" /> : <Play size={11} fill="currentColor" />}
                      {active ? 'ON' : 'OFF'}
                    </button>
                  </div>

                  <div className="mt-auto pt-8">
                    <div className="flex items-end justify-between gap-2">
                      <h3 className="font-display text-[28px] leading-none text-paper drop-shadow-[2px_2px_0_rgba(0,0,0,0.8)]">
                        {name}
                      </h3>
                      <span className="text-[8px] font-extrabold uppercase tracking-[0.12em] text-paper/60">
                        0{index + 1}
                      </span>
                    </div>
                    <p className="mt-1 line-clamp-2 max-w-[92%] text-[10.5px] leading-relaxed text-paper/70">
                      {t(layer.descriptionKey as never)}
                    </p>

                    <div className="tile-controls mt-2.5">
                      <div className="flex items-center gap-2">
                        <AudioLines size={11} className="shrink-0 text-paper/50" />
                        <AudioSlider
                          value={volume}
                          onChange={(next) => setAmbienceVolume(layer.id, next)}
                          label={t('audio.volume', { name })}
                          disabled={isMissing}
                        />
                        <span className="w-8 shrink-0 text-right text-[9px] font-bold tabular-nums text-paper/60">
                          {formatNumber(Math.round(volume * 100))}%
                        </span>
                      </div>
                      {isMissing && (
                        <button
                          type="button"
                          className="mt-1 text-left text-[9px] font-bold uppercase tracking-[0.06em] text-comic-yellow underline-offset-4 hover:underline"
                          onClick={() => setLibraryOpen(true)}
                        >
                          + {t('audio.addLocalFile')}
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              </article>
            )
          })}
        </div>
      </section>

      <section className="panel mt-7 rounded-2xl p-4 sm:p-5">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="eyebrow eyebrow-cyan">SCORE SHELF</p>
            <h2 className="mt-1.5 font-display text-3xl text-star">{t('sound.musicHeading')}</h2>
          </div>
          <p className="text-[10.5px] text-mist/55">{t('sound.musicIntro')}</p>
        </div>

        <div className="mt-3 flex gap-1.5 overflow-x-auto pb-1 no-scrollbar">
          {MUSIC_CATEGORIES.map((item) => {
            const color = MUSIC_CATEGORY_COLORS[item]
            const active = category === item
            return (
              <button
                key={item}
                type="button"
                onClick={() => setCategory(item)}
                className={`shrink-0 border-2 px-2.5 py-1 text-[9px] font-extrabold uppercase tracking-[0.1em] transition-transform ${
                  active ? 'text-ink' : 'border-line/70 text-mist/70 hover:text-star'
                }`}
                style={active ? { background: color, borderColor: '#0b0910' } : undefined}
              >
                {t(`audio.category.${item}` as never)}
              </button>
            )
          })}
        </div>
        <p className="mt-2 text-[10.5px] text-mist/55">
          {t(`audio.category.${category}.desc` as never)}
        </p>

        <div className="mt-3 grid gap-2.5 sm:grid-cols-2">
          {tracks.map((track) => {
            const active = musicTrackId === track.id
            const playing = active && musicStatus === 'playing'
            const loading = loadingTrackId === track.id || (active && musicStatus === 'loading')
            const isMissing = missing[track.id]
            return (
              <article
                key={track.id}
                className="relative overflow-hidden rounded-lg border-2 border-line/70 p-3"
                style={{
                  background: `linear-gradient(120deg, ${track.accent}26, #0d0c12 58%)`,
                  boxShadow: active ? `4px 4px 0 ${track.accent}` : '4px 4px 0 rgba(0,0,0,0.65)',
                }}
              >
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => {
                      if (isMissing) setLibraryOpen(true)
                      else void toggleTrack(track.id)
                    }}
                    className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border-2 border-ink"
                    style={{ background: track.accent, color: '#0b0910' }}
                    aria-label={
                      playing
                        ? t('audio.pauseTrack', { name: track.title })
                        : t('audio.playTrack', { name: track.title })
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
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-display text-[20px] leading-none text-star">
                      {track.title}
                    </p>
                    <p className="mt-1 truncate text-[9px] font-extrabold uppercase tracking-[0.1em] text-mist/55">
                      {t(`audio.category.${track.category}` as never)} ·{' '}
                      {localAssetIds.includes(track.id) ? t('audio.localFile') : 'LOOP'}
                    </p>
                  </div>
                  {isMissing ? (
                    <button
                      type="button"
                      className="chip chip-amber !py-0.5 !text-[7.5px]"
                      onClick={() => setLibraryOpen(true)}
                    >
                      {t('audio.trackMissing')}
                    </button>
                  ) : active ? (
                    <span className="equalizer" data-paused={!playing}>
                      <span />
                      <span />
                      <span />
                    </span>
                  ) : null}
                </div>
              </article>
            )
          })}
        </div>
        {currentTrack && musicStatus !== 'playing' && (
          <button
            type="button"
            className="mt-3 text-[10px] font-bold text-mist/55 underline-offset-4 hover:text-star hover:underline"
            onClick={() => void playTrack(currentTrack.id)}
          >
            {currentTrack.title} · {t('common.play')}
          </button>
        )}
      </section>

      <p className="mt-5 text-center text-[9.5px] leading-relaxed text-mist/35">{t('sound.footerNote')}</p>

      <AudioLibraryModal open={libraryOpen} onClose={() => setLibraryOpen(false)} />
    </div>
  )
}
