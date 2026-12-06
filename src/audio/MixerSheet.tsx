import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { useLocation } from 'react-router-dom'
import { AudioLines, Library, SlidersHorizontal, Volume2, VolumeX, X } from 'lucide-react'
import { useI18n } from '@/i18n'
import { AudioSlider } from '@/components/AudioSlider'
import { AMBIENCE_LAYERS, MUSIC_BY_ID, CROSSFADE_SECONDS } from './catalog'
import { useAudioStore } from './store'
import { useMixerSheet } from './mixerStore'
import { AudioLibraryModal } from './AudioLibrary'
import { useOverlayBack } from '@/lib/overlayHistory'

export function MixerSheet() {
  const { t, formatNumber } = useI18n()
  const open = useMixerSheet((state) => state.open)
  const closeMixer = useMixerSheet((state) => state.closeMixer)
  const location = useLocation()
  const [libraryOpen, setLibraryOpen] = useState(false)

  const musicTrackId = useAudioStore((state) => state.musicTrackId)
  const musicStatus = useAudioStore((state) => state.musicStatus)
  const musicVolume = useAudioStore((state) => state.musicVolume)
  const masterVolume = useAudioStore((state) => state.masterVolume)
  const muted = useAudioStore((state) => state.muted)
  const ambience = useAudioStore((state) => state.ambience)
  const missing = useAudioStore((state) => state.missing)
  const localTracks = useAudioStore((state) => state.localTracks)
  const toggleTrack = useAudioStore((state) => state.toggleTrack)
  const startAmbience = useAudioStore((state) => state.startAmbience)
  const setAmbienceVolume = useAudioStore((state) => state.setAmbienceVolume)
  const setMasterVolume = useAudioStore((state) => state.setMasterVolume)
  const setMusicVolume = useAudioStore((state) => state.setMusicVolume)
  const setMuted = useAudioStore((state) => state.setMuted)
  const stopAll = useAudioStore((state) => state.stopAll)

  useOverlayBack(open, closeMixer)

  const track = musicTrackId ? MUSIC_BY_ID.get(musicTrackId) : undefined
  const localTrack = musicTrackId
    ? localTracks.find((candidate) => candidate.trackId === musicTrackId)
    : undefined

  useEffect(() => {
    closeMixer()
  }, [location.pathname, closeMixer])

  useEffect(() => {
    if (!open) return
    const previous = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') closeMixer()
    }
    document.addEventListener('keydown', onKey)
    return () => {
      document.body.style.overflow = previous
      document.removeEventListener('keydown', onKey)
    }
  }, [open, closeMixer])

  if (!open) return null

  return createPortal(
    <div className="fixed inset-0 z-[70] flex items-end justify-center sm:items-center sm:p-6">
      <button
        type="button"
        className="absolute inset-0 bg-[rgba(4,3,8,0.78)]"
        onClick={closeMixer}
        aria-label={t('common.close')}
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-label={t('sound.mixerHeading')}
        className="panel relative z-10 max-h-[88dvh] w-full max-w-xl overflow-hidden rounded-b-none border-b-0 pb-[var(--safe-bottom)] sm:rounded-2xl sm:border-b-2"
        style={{ animation: 'sheet-up 240ms cubic-bezier(0.22, 1, 0.36, 1) both' }}
      >
        <div className="comic-panel-strip h-[4px]" />
        <div className="flex items-start justify-between gap-3 border-b-2 border-line/70 px-4 py-3.5">
          <div>
            <p className="comic-kicker">
              <SlidersHorizontal size={10} />
              {t('sound.mixerHeading')}
            </p>
            <h2 className="mt-2 font-display text-2xl text-star">{t('sound.mixerHeading')}</h2>
            <p className="mt-0.5 text-[10.5px] text-mist/60">{t('sound.mixerIntro')}</p>
          </div>
          <button type="button" className="icon-btn h-8 w-8 shrink-0" onClick={closeMixer} aria-label={t('common.close')}>
            <X size={16} />
          </button>
        </div>

        <div className="max-h-[62dvh] overflow-y-auto px-4 py-4">
          <div className="rounded-xl border-2 border-line/70 bg-ink/60 p-3">
            <div className="flex items-center justify-between gap-2">
              <p className="eyebrow">{t('sound.nowTitle')}</p>
              <span className={`chip !py-0.5 !text-[8px] ${musicStatus === 'playing' ? 'chip-amber' : ''}`}>
                {musicStatus === 'playing' ? t('sound.playing') : t('sound.paused')}
              </span>
            </div>
            <div className="mt-2 flex items-center gap-2">
              <button
                type="button"
                className="icon-btn h-9 w-9 shrink-0"
                onClick={() => (musicTrackId ? void toggleTrack(musicTrackId) : undefined)}
                aria-label={musicStatus === 'playing' ? t('common.pause') : t('common.resume')}
                disabled={!musicTrackId}
              >
                <AudioLines size={16} />
              </button>
              <div className="min-w-0 flex-1">
                <p className="truncate text-[12px] font-bold text-star">
                  {track?.title ?? localTrack?.name ?? t('sound.silent')}
                </p>
                <AudioSlider
                  value={musicVolume}
                  onChange={setMusicVolume}
                  label={t('audio.volume', { name: t('audio.music') })}
                />
              </div>
              <span className="w-8 text-right text-[10px] tabular-nums text-mist/60">
                {formatNumber(Math.round(musicVolume * 100))}%
              </span>
            </div>
          </div>

          <div className="mt-4 flex items-center justify-between gap-2">
            <p className="eyebrow">{t('audio.ambience')}</p>
            <span className="text-[9px] uppercase tracking-[0.14em] text-dim">
              {t('audio.activeLayers', {
                count: Object.values(ambience).filter((value) => value > 0).length,
              })}
            </span>
          </div>
          <div className="mt-2 space-y-1.5">
            {AMBIENCE_LAYERS.map((layer) => {
              const volume = ambience[layer.id] ?? 0
              const active = volume > 0
              const isMissing = missing[layer.id]
              const name = t(layer.nameKey as never)
              return (
                <div
                  key={layer.id}
                  className="flex items-center gap-2 rounded-lg border border-line/60 bg-abyss/80 px-2 py-1.5"
                  style={{ borderLeft: `4px solid ${layer.color}` }}
                >
                  <button
                    type="button"
                    onClick={() => {
                      if (isMissing) setLibraryOpen(true)
                      else if (active) setAmbienceVolume(layer.id, 0)
                      else void startAmbience(layer.id, 0.5)
                    }}
                    className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-md border ${
                      active ? 'border-comic-yellow bg-comic-yellow text-ink' : 'border-line text-mist'
                    }`}
                    aria-label={
                      active
                        ? t('sound.stopLayer', { name })
                        : t('sound.startLayer', { name })
                    }
                    aria-pressed={active}
                  >
                    <AudioLines size={12} />
                  </button>
                  <span className="w-[82px] shrink-0 truncate text-[10.5px] font-bold text-star">{name}</span>
                  <AudioSlider
                    value={volume}
                    onChange={(next) => setAmbienceVolume(layer.id, next)}
                    label={t('audio.volume', { name })}
                    disabled={isMissing}
                  />
                  <span className="w-7 text-right text-[9px] tabular-nums text-mist/50">
                    {Math.round(volume * 100)}
                  </span>
                </div>
              )
            })}
          </div>

          <div className="mt-4 flex items-center gap-2 rounded-xl border-2 border-line/70 p-2.5">
            <button
              type="button"
              className="icon-btn h-8 w-8 shrink-0"
              onClick={() => setMuted(!muted)}
              aria-label={muted ? t('audio.unmute') : t('audio.mute')}
            >
              {muted || masterVolume === 0 ? <VolumeX size={15} /> : <Volume2 size={15} />}
            </button>
            <span className="w-12 shrink-0 text-[9px] font-bold uppercase tracking-[0.08em] text-mist/60">
              {t('audio.masterVolume')}
            </span>
            <AudioSlider
              value={muted ? 0 : masterVolume}
              onChange={(value) => {
                if (muted) setMuted(false)
                setMasterVolume(value)
              }}
              label={t('audio.masterVolume')}
            />
            <span className="w-8 text-right text-[10px] tabular-nums text-mist/60">
              {formatNumber(Math.round((muted ? 0 : masterVolume) * 100))}%
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t-2 border-line/70 px-4 py-3">
          <p className="hidden text-[9px] leading-relaxed text-mist/40 sm:block">
            {t('sound.crossfadeHint', { seconds: Math.round(CROSSFADE_SECONDS) })}
          </p>
          <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row">
            <button
              type="button"
              className="btn btn-secondary btn-sm w-full sm:w-auto"
              onClick={() => setLibraryOpen(true)}
            >
              <Library size={11} />
              {t('audio.openLibrary')}
            </button>
            <button
              type="button"
              className="btn btn-ghost btn-sm w-full text-rose-200/75 sm:w-auto"
              onClick={() => {
                stopAll()
                closeMixer()
              }}
            >
              <VolumeX size={11} />
              {t('audio.stopAll')}
            </button>
          </div>
        </div>
      </div>

      <AudioLibraryModal open={libraryOpen} onClose={() => setLibraryOpen(false)} />
    </div>,
    document.body,
  )
}
