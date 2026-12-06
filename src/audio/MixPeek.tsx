import { useEffect } from 'react'
import { createPortal } from 'react-dom'
import { useLocation } from 'react-router-dom'
import { AudioLines, Pause, Play, Volume2, VolumeX, X } from 'lucide-react'
import { useI18n } from '@/i18n'
import { AudioSlider } from '@/components/AudioSlider'
import { AMBIENCE_BY_ID, MUSIC_BY_ID } from './catalog'
import { useAudioStore } from './store'
import { useMixerSheet } from './mixerStore'
import { resolveAudioPreset } from './presetMix'
import { useOverlayBack } from '@/lib/overlayHistory'

/**
 * The compact "what is playing" sheet opened from the bottom bar. It lists the
 * music and the ambience layers of the current mix only — no library, no layer
 * picker, no master section — so it stays short and readable on a phone.
 */
export function MixPeek() {
  const { t, formatNumber } = useI18n()
  const open = useMixerSheet((state) => state.peek)
  const closePeek = useMixerSheet((state) => state.closePeek)
  const location = useLocation()

  const musicTrackId = useAudioStore((state) => state.musicTrackId)
  const musicStatus = useAudioStore((state) => state.musicStatus)
  const musicVolume = useAudioStore((state) => state.musicVolume)
  const masterVolume = useAudioStore((state) => state.masterVolume)
  const muted = useAudioStore((state) => state.muted)
  const ambience = useAudioStore((state) => state.ambience)
  const activeAmbience = useAudioStore((state) => state.activeAmbience)
  const localTracks = useAudioStore((state) => state.localTracks)
  const presetId = useAudioStore((state) => state.presetId)
  const customPresets = useAudioStore((state) => state.customPresets)
  const presetOverrides = useAudioStore((state) => state.presetOverrides)
  const toggleTrack = useAudioStore((state) => state.toggleTrack)
  const setMusicVolume = useAudioStore((state) => state.setMusicVolume)
  const pauseAmbience = useAudioStore((state) => state.pauseAmbience)
  const resumeAmbience = useAudioStore((state) => state.resumeAmbience)
  const setAmbienceVolume = useAudioStore((state) => state.setAmbienceVolume)
  const setMuted = useAudioStore((state) => state.setMuted)

  useOverlayBack(open, closePeek)

  useEffect(() => {
    closePeek()
  }, [location.pathname, closePeek])

  useEffect(() => {
    if (!open) return
    const previous = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') closePeek()
    }
    document.addEventListener('keydown', onKey)
    return () => {
      document.body.style.overflow = previous
      document.removeEventListener('keydown', onKey)
    }
  }, [open, closePeek])

  if (!open) return null

  const track = musicTrackId ? MUSIC_BY_ID.get(musicTrackId) : undefined
  const localTrack = musicTrackId
    ? localTracks.find((candidate) => candidate.trackId === musicTrackId)
    : undefined
  const preset = presetId
    ? resolveAudioPreset(presetId, customPresets, presetOverrides)
    : null
  const layers = Object.entries(ambience).flatMap(([id, volume]) => {
    if (volume <= 0.01) return []
    const layer = AMBIENCE_BY_ID.get(id)
    if (!layer) return []
    return [{ layer, volume, playing: (activeAmbience[id] ?? 0) > 0.01 }]
  })

  return createPortal(
    <div className="fixed inset-0 z-[70] flex items-end justify-center">
      <button
        type="button"
        className="absolute inset-0 bg-[rgba(4,3,8,0.72)]"
        onClick={closePeek}
        aria-label={t('common.close')}
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-label={t('sound.nowTitle')}
        className="panel relative z-10 w-full max-w-md rounded-b-none border-b-0 pb-[var(--safe-bottom)] sm:mb-6 sm:rounded-2xl sm:border-b-2"
        style={{ animation: 'sheet-up 220ms cubic-bezier(0.22, 1, 0.36, 1) both' }}
      >
        <div className="comic-panel-strip h-[3px]" />
        <div className="flex items-start justify-between gap-2 px-4 pb-2 pt-3">
          <div className="min-w-0">
            <p className="eyebrow">{t('sound.nowTitle')}</p>
            <p className="mt-1 truncate font-display text-lg leading-tight text-star">
              {preset?.name ?? t('sound.nowTitle')}
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-1">
            <button
              type="button"
              className="icon-btn h-8 w-8"
              onClick={() => setMuted(!muted)}
              aria-label={muted ? t('audio.unmute') : t('audio.mute')}
            >
              {muted || masterVolume === 0 ? <VolumeX size={14} /> : <Volume2 size={14} />}
            </button>
            <button
              type="button"
              className="icon-btn h-8 w-8"
              onClick={closePeek}
              aria-label={t('common.close')}
            >
              <X size={15} />
            </button>
          </div>
        </div>

        <div className="max-h-[52dvh] space-y-1.5 overflow-y-auto px-3 pb-4">
          {musicTrackId && (
            <div className="flex items-center gap-2 rounded-xl border border-line/50 bg-abyss/70 px-2.5 py-2">
              <button
                type="button"
                className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-md border ${
                  musicStatus === 'playing'
                    ? 'border-comic-yellow bg-comic-yellow text-ink'
                    : 'border-line text-mist'
                }`}
                onClick={() => void toggleTrack(musicTrackId)}
                aria-label={musicStatus === 'playing' ? t('common.pause') : t('common.play')}
              >
                {musicStatus === 'playing' ? (
                  <Pause size={13} fill="currentColor" />
                ) : (
                  <Play size={13} fill="currentColor" />
                )}
              </button>
              <div className="min-w-0 flex-1">
                <p className="truncate text-[11px] font-semibold text-star">
                  {track?.title ?? localTrack?.name ?? t('sound.silent')}
                </p>
                <AudioSlider
                  value={musicVolume}
                  onChange={setMusicVolume}
                  label={t('audio.volume', { name: t('audio.music') })}
                />
              </div>
              <span className="w-7 shrink-0 text-right text-[9px] tabular-nums text-mist/50">
                {formatNumber(Math.round(musicVolume * 100))}%
              </span>
            </div>
          )}

          {layers.map(({ layer, volume, playing }) => {
            const name = t(layer.nameKey as never)
            return (
              <div
                key={layer.id}
                className="flex items-center gap-2 rounded-xl border border-line/50 bg-abyss/70 px-2.5 py-2"
                style={{ borderLeft: `4px solid ${layer.color}` }}
              >
                <button
                  type="button"
                  className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-md border ${
                    playing ? 'border-comic-yellow bg-comic-yellow text-ink' : 'border-line text-mist'
                  }`}
                  onClick={() => (playing ? pauseAmbience(layer.id) : resumeAmbience(layer.id))}
                  aria-label={playing ? t('sound.stopLayer', { name }) : t('sound.startLayer', { name })}
                  aria-pressed={playing}
                >
                  {playing ? <Pause size={12} fill="currentColor" /> : <AudioLines size={13} />}
                </button>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[11px] font-semibold text-star">{name}</p>
                  <AudioSlider
                    value={volume}
                    onChange={(next) => setAmbienceVolume(layer.id, next)}
                    label={t('audio.volume', { name })}
                  />
                </div>
                <span className="w-7 shrink-0 text-right text-[9px] tabular-nums text-mist/50">
                  {formatNumber(Math.round(volume * 100))}%
                </span>
              </div>
            )
          })}

          {!musicTrackId && layers.length === 0 && (
            <p className="px-2 py-4 text-center text-[11px] text-mist/55">{t('sound.noActiveLayers')}</p>
          )}
        </div>
      </div>
    </div>,
    document.body,
  )
}
