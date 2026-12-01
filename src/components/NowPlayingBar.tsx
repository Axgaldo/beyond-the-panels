import type { CSSProperties } from 'react'
import { Link } from 'react-router-dom'
import {
  ChevronRight,
  Loader2,
  Pause,
  Play,
  Volume2,
  VolumeX,
  AudioLines,
  AlertTriangle,
} from 'lucide-react'
import { useI18n } from '@/i18n'
import { AMBIENCE_BY_ID, MUSIC_BY_ID } from '@/audio/catalog'
import { useAudioStore } from '@/audio/store'

function Equalizer({ paused }: { paused: boolean }) {
  return (
    <span className="equalizer" data-paused={paused} aria-hidden="true">
      <span />
      <span />
      <span />
    </span>
  )
}

function MiniCover({ accent, active }: { accent: string; active: boolean }) {
  return (
    <div
      className="relative flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-white/10"
      style={{
        background: `radial-gradient(circle at 30% 20%, ${accent}55, rgba(8,6,24,0.95) 68%)`,
      }}
    >
      <div
        className={`h-6 w-6 rounded-full border border-white/25 ${active ? 'animate-spin-slow' : ''}`}
        style={{ borderColor: `${accent}88` }}
      />
      <div className="absolute h-1.5 w-1.5 rounded-full" style={{ background: accent }} />
    </div>
  )
}

export function NowPlayingBar() {
  const { t } = useI18n()
  const musicTrackId = useAudioStore((state) => state.musicTrackId)
  const musicStatus = useAudioStore((state) => state.musicStatus)
  const loadingTrackId = useAudioStore((state) => state.loadingTrackId)
  const activeAmbience = useAudioStore((state) => state.activeAmbience)
  const ambience = useAudioStore((state) => state.ambience)
  const masterVolume = useAudioStore((state) => state.masterVolume)
  const muted = useAudioStore((state) => state.muted)
  const musicVolume = useAudioStore((state) => state.musicVolume)
  const missing = useAudioStore((state) => state.missing)
  const toggleTrack = useAudioStore((state) => state.toggleTrack)
  const setMasterVolume = useAudioStore((state) => state.setMasterVolume)
  const setMuted = useAudioStore((state) => state.setMuted)

  const track = musicTrackId ? MUSIC_BY_ID.get(musicTrackId) : undefined
  const activeLayers = Object.entries(activeAmbience).filter(([, volume]) => volume > 0)
  const desiredLayers = Object.entries(ambience).filter(([, volume]) => volume > 0)
  const hasSomething = Boolean(track) || activeLayers.length > 0 || desiredLayers.length > 0 || Boolean(loadingTrackId)
  if (!hasSomething) return null

  const paused = musicStatus !== 'playing'
  const isMissing = Boolean(musicTrackId && missing[musicTrackId])
  const layerNames = activeLayers
    .map(([id]) => {
      const layer = AMBIENCE_BY_ID.get(id)
      return layer ? t(layer.nameKey as never) : id
    })
    .slice(0, 3)
    .join(' · ')

  return (
    <div className="pointer-events-none fixed inset-x-3 bottom-[calc(62px+var(--safe-bottom))] z-40 lg:inset-x-auto lg:bottom-5 lg:left-[calc(var(--sidebar-width)+1.5rem)] lg:right-6">
      <div className="panel pointer-events-auto flex items-center gap-3 rounded-2xl px-3 py-2.5 shadow-2xl sm:px-4">
        <Link to="/sound" className="flex min-w-0 flex-1 items-center gap-3" aria-label={t('nav.sound')}>
          <MiniCover accent={track?.accent ?? '#9a7dff'} active={!paused && Boolean(track)} />
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <p className="truncate text-[12.5px] font-semibold text-star">
                {track ? track.title : t('audio.nowPlaying')}
              </p>
              {track && <Equalizer paused={paused} />}
              {isMissing && <AlertTriangle size={12} className="shrink-0 text-amber-300" />}
            </div>
            <p className="mt-0.5 truncate text-[10.5px] text-mist/80">
              {isMissing
                ? t('audio.trackMissing')
                : activeLayers.length > 0
                  ? `${t('audio.activeLayers', { count: activeLayers.length })}${layerNames ? ` · ${layerNames}` : ''}`
                  : paused
                    ? t('sound.paused')
                    : t('sound.playing')}
            </p>
          </div>
        </Link>

        <div className="flex items-center gap-0.5">
          {musicTrackId && (
            <button
              type="button"
              className="icon-btn h-9 w-9 rounded-full"
              onClick={() => void toggleTrack(musicTrackId)}
              aria-label={paused ? t('common.resume') : t('common.pause')}
            >
              {musicStatus === 'loading' || loadingTrackId ? (
                <Loader2 size={16} className="animate-spin" />
              ) : paused ? (
                <Play size={16} fill="currentColor" />
              ) : (
                <Pause size={16} fill="currentColor" />
              )}
            </button>
          )}

          <div className="hidden items-center gap-2 pl-2 sm:flex">
            <button
              type="button"
              className="icon-btn h-8 w-8"
              onClick={() => setMuted(!muted)}
              aria-label={muted ? t('audio.unmute') : t('audio.mute')}
            >
              {muted || masterVolume === 0 ? <VolumeX size={15} /> : <Volume2 size={15} />}
            </button>
            <input
              type="range"
              min={0}
              max={1}
              step={0.01}
              value={muted ? 0 : masterVolume}
              onChange={(event) => {
                if (muted) setMuted(false)
                setMasterVolume(Number(event.target.value))
              }}
              className="audio-range w-20"
              style={{ '--range-fill': `${(muted ? 0 : masterVolume) * 100}%` } as CSSProperties}
              aria-label={t('audio.masterVolume')}
            />
          </div>

          <Link
            to="/sound"
            className="icon-btn ml-1 h-8 w-8"
            aria-label={t('nav.sound')}
            title={t('nav.sound')}
          >
            <ChevronRight size={16} />
          </Link>
        </div>
      </div>

      <div className="mt-1.5 flex justify-end pr-2 lg:hidden">
        <span className="chip chip-violet gap-1.5 !border-line/60 !py-1">
          <AudioLines size={10} />
          {t('audio.music')} {Math.round(musicVolume * 100)}%
        </span>
      </div>
    </div>
  )
}
