import { Link, useLocation } from 'react-router-dom'
import {
  ChevronRight,
  Loader2,
  Pause,
  Play,
  SlidersHorizontal,
  Volume2,
  VolumeX,
  AlertTriangle,
} from 'lucide-react'
import { useI18n } from '@/i18n'
import { AMBIENCE_BY_ID, MUSIC_BY_ID, publicAssetUrl } from '@/audio/catalog'
import { resolveAudioPreset } from '@/audio/presetMix'
import { useAudioStore } from '@/audio/store'
import { useMixerSheet } from '@/audio/mixerStore'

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
      className="relative flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-md border-2 border-ink"
      style={{ background: `linear-gradient(135deg, ${accent}, #0b0910)` }}
    >
      <div
        className={`h-5 w-5 rounded-full border-2 border-paper/70 ${active ? 'animate-spin-slow' : ''}`}
      />
      <div className="absolute h-1.5 w-1.5 rounded-full bg-paper" />
    </div>
  )
}

export function NowPlayingBar() {
  const { t } = useI18n()
  const { pathname } = useLocation()
  // The Watcher is a chat: the floating player would sit on the composer on
  // phones. Audio keeps playing; the bar is hidden there on small screens.
  const hideOnWatcherMobile = pathname.startsWith('/watcher')
  const openMixer = useMixerSheet((state) => state.openMixer)
  const openPeek = useMixerSheet((state) => state.openPeek)
  const musicTrackId = useAudioStore((state) => state.musicTrackId)
  const musicStatus = useAudioStore((state) => state.musicStatus)
  const loadingTrackId = useAudioStore((state) => state.loadingTrackId)
  const activeAmbience = useAudioStore((state) => state.activeAmbience)
  const ambience = useAudioStore((state) => state.ambience)
  const masterVolume = useAudioStore((state) => state.masterVolume)
  const muted = useAudioStore((state) => state.muted)
  const missing = useAudioStore((state) => state.missing)
  const localTracks = useAudioStore((state) => state.localTracks)
  const presetId = useAudioStore((state) => state.presetId)
  const customPresets = useAudioStore((state) => state.customPresets)
  const presetOverrides = useAudioStore((state) => state.presetOverrides)
  const mixPaused = useAudioStore((state) => state.mixPaused)
  const toggleMix = useAudioStore((state) => state.toggleMix)
  const setMuted = useAudioStore((state) => state.setMuted)

  const track = musicTrackId ? MUSIC_BY_ID.get(musicTrackId) : undefined
  const localTrack = musicTrackId
    ? localTracks.find((candidate) => candidate.trackId === musicTrackId)
    : undefined
  const preset = presetId
    ? resolveAudioPreset(presetId, customPresets, presetOverrides)
    : null
  const presetImage = preset?.image ? publicAssetUrl(preset.image) : null
  const activeLayers = Object.entries(activeAmbience).filter(([, volume]) => volume > 0)
  const desiredLayers = Object.entries(ambience).filter(([, volume]) => volume > 0)
  const anyPlaying =
    musicStatus === 'playing' || musicStatus === 'loading' || activeLayers.length > 0
  const hasSomething =
    Boolean(preset) ||
    Boolean(track) ||
    activeLayers.length > 0 ||
    desiredLayers.length > 0 ||
    Boolean(loadingTrackId)
  if (!hasSomething) return null

  const isMissing = Boolean(musicTrackId && missing[musicTrackId])
  const layerNames = activeLayers
    .map(([id]) => {
      const layer = AMBIENCE_BY_ID.get(id)
      return layer ? t(layer.nameKey as never) : id
    })
    .slice(0, 2)
    .join(' · ')
  const primaryLabel = preset?.name ?? track?.title ?? localTrack?.name ?? t('sound.silent')

  return (
    <div
      className={`pointer-events-none fixed inset-x-3 bottom-[calc(56px+var(--safe-bottom)+8px)] z-40 lg:inset-x-auto lg:bottom-5 lg:right-6 lg:w-[410px] ${
        hideOnWatcherMobile ? 'hidden lg:block' : ''
      }`}
    >
      <div className="panel pointer-events-auto flex items-center gap-2 rounded-xl px-2.5 py-2 sm:px-3">
        <div className="absolute inset-x-0 top-0 h-[3px] comic-panel-strip opacity-80" />
        <button
          type="button"
          onClick={openPeek}
          className="flex min-w-0 flex-1 items-center gap-2.5 text-left"
          aria-label={t('sound.openMix')}
        >
          {presetImage ? (
            <img
              src={presetImage}
              alt=""
              className="h-10 w-10 shrink-0 rounded-md border-2 border-ink object-cover"
            />
          ) : (
            <MiniCover accent={track?.accent ?? '#ffcd4a'} active={anyPlaying && Boolean(musicTrackId)} />
          )}
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <p className="truncate text-[11.5px] font-extrabold text-star">{primaryLabel}</p>
              {(preset || musicTrackId) && <Equalizer paused={!anyPlaying} />}
              {isMissing && <AlertTriangle size={11} className="shrink-0 text-comic-yellow" />}
            </div>
            <p className="mt-0.5 truncate text-[9.5px] text-mist/65">
              {isMissing
                ? t('audio.trackMissing')
                : activeLayers.length > 0
                  ? `${t('audio.activeLayers', { count: activeLayers.length })}${layerNames ? ` · ${layerNames}` : ''}`
                  : mixPaused || !anyPlaying
                    ? t('sound.paused')
                    : t('sound.playing')}
            </p>
          </div>
        </button>

        <button
          type="button"
          className="icon-btn h-8 w-8 rounded-md"
          onClick={() => setMuted(!muted)}
          aria-label={muted ? t('audio.unmute') : t('audio.mute')}
        >
          {muted || masterVolume === 0 ? <VolumeX size={14} /> : <Volume2 size={14} />}
        </button>

        <button
          type="button"
          className="flex h-8 w-8 items-center justify-center rounded-md border-2 border-ink bg-comic-yellow text-ink"
          onClick={() => void toggleMix()}
          aria-label={anyPlaying ? t('common.pause') : t('common.resume')}
        >
          {musicStatus === 'loading' || loadingTrackId ? (
            <Loader2 size={14} className="animate-spin" />
          ) : anyPlaying ? (
            <Pause size={14} fill="currentColor" />
          ) : (
            <Play size={14} fill="currentColor" />
          )}
        </button>

        <button
          type="button"
          className="icon-btn h-8 w-8 rounded-md"
          onClick={openMixer}
          aria-label={t('sound.mixerHeading')}
          title={t('sound.mixerHeading')}
        >
          <SlidersHorizontal size={14} />
        </button>

        <Link to="/sound" className="icon-btn hidden h-8 w-8 rounded-md sm:flex" aria-label={t('nav.sound')}>
          <ChevronRight size={14} />
        </Link>
      </div>
    </div>
  )
}
