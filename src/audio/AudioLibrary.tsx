import { useEffect, useRef, useState } from 'react'
import { Check, Loader2, Plus, Trash2, Upload, X } from 'lucide-react'
import { useI18n } from '@/i18n'
import { AMBIENCE_LAYERS, MUSIC_TRACKS } from './catalog'
import { getAudioStorageSize, listAudioAssets, type LocalAudioSummary } from './localLibrary'
import { useAudioStore } from './store'
import { notify } from '@/store/toast'
import { Modal } from '@/components/Modal'
import { formatBytes } from '@/lib/format'

function errorMessage(code: string): 'errors.audioTooLarge' | 'errors.audioType' | 'errors.storageUnavailable' | 'errors.audioStorageFull' | 'errors.audioLoad' {
  if (code === 'audio-too-large') return 'errors.audioTooLarge'
  if (code === 'audio-type') return 'errors.audioType'
  if (code === 'storage-unavailable') return 'errors.storageUnavailable'
  if (/quota|storage/i.test(code)) return 'errors.audioStorageFull'
  return 'errors.audioLoad'
}

export function AudioLibraryModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { t, language } = useI18n()
  const localAssetIds = useAudioStore((state) => state.localAssetIds)
  const localTracks = useAudioStore((state) => state.localTracks)
  const missing = useAudioStore((state) => state.missing)
  const assignLocalAudio = useAudioStore((state) => state.assignLocalAudio)
  const removeLocalAudio = useAudioStore((state) => state.removeLocalAudio)
  const addLocalTrack = useAudioStore((state) => state.addLocalTrack)
  const removeLocalTrack = useAudioStore((state) => state.removeLocalTrack)
  const [assets, setAssets] = useState<LocalAudioSummary[]>([])
  const [size, setSize] = useState(0)
  const [busyId, setBusyId] = useState<string | null>(null)
  const [confirmId, setConfirmId] = useState<string | null>(null)
  const [confirmTrackId, setConfirmTrackId] = useState<string | null>(null)
  const [pendingId, setPendingId] = useState<string | null>(null)
  const fileRef = useRef<HTMLInputElement | null>(null)

  useEffect(() => {
    if (!open) return
    void (async () => {
      setAssets(await listAudioAssets())
      setSize(await getAudioStorageSize())
    })()
  }, [open, localAssetIds])

  const byId = new Map(assets.map((asset) => [asset.trackId, asset]))

  const onPick = (id: string | null) => {
    setPendingId(id)
    if (fileRef.current) fileRef.current.multiple = id === null
    fileRef.current?.click()
  }

  const onFiles = async (files: FileList | null) => {
    if (!files?.length) return
    const id = pendingId
    setBusyId(id ?? 'personal-library')
    try {
      if (id) {
        await assignLocalAudio(id, files[0])
        notify(t('audio.assigned'), 'success')
      } else {
        const results = await Promise.allSettled(Array.from(files, (file) => addLocalTrack(file)))
        const added = results.filter((result) => result.status === 'fulfilled').length
        const failed = results.find((result): result is PromiseRejectedResult => result.status === 'rejected')
        if (added === 1) notify(t('audio.trackAdded'), 'success')
        else if (added > 1) notify(t('audio.tracksAdded', { count: added }), 'success')
        if (failed) {
          const code = failed.reason instanceof Error
            ? `${failed.reason.name} ${failed.reason.message}`
            : 'audio-load'
          notify(t(errorMessage(code)), 'error')
        }
      }
      setAssets(await listAudioAssets())
      setSize(await getAudioStorageSize())
    } catch (error) {
      const code = error instanceof Error ? `${error.name} ${error.message}` : 'audio-load'
      notify(t(errorMessage(code)), 'error')
    } finally {
      setBusyId(null)
      setPendingId(null)
      if (fileRef.current) fileRef.current.value = ''
    }
  }

  const onRemove = async (id: string, personal = false) => {
    setBusyId(id)
    try {
      if (personal) await removeLocalTrack(id)
      else await removeLocalAudio(id)
      setAssets(await listAudioAssets())
      setSize(await getAudioStorageSize())
      setConfirmId(null)
      setConfirmTrackId(null)
      notify(t('audio.removed'))
    } finally {
      setBusyId(null)
    }
  }

  const renderSlotRow = (id: string, title: string, subtitle: string) => {
    const asset = byId.get(id)
    const isMissing = missing[id]
    return (
      <div key={id} className="flex flex-wrap items-center gap-3 border-b border-line/50 px-1 py-3 last:border-0">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <p className="truncate text-[13px] font-medium text-star">{title}</p>
            {asset ? (
              <span className="chip chip-cyan !py-0.5 !text-[9px]">{t('audio.localFile')}</span>
            ) : isMissing ? (
              <span className="chip chip-amber !py-0.5 !text-[9px]">{t('audio.trackMissing')}</span>
            ) : (
              <span className="chip !py-0.5 !text-[9px]">{t('audio.bundledFile')}</span>
            )}
          </div>
          <p className="mt-0.5 truncate text-[11px] text-mist/65">
            {asset ? `${asset.name} · ${formatBytes(asset.size, language)}` : subtitle}
          </p>
        </div>
        <div className="flex items-center gap-1.5">
          {busyId === id ? (
            <span className="icon-btn h-8 w-8"><Loader2 size={14} className="animate-spin" /></span>
          ) : (
            <button type="button" className="btn btn-secondary btn-sm" onClick={() => onPick(id)}>
              {asset ? <Upload size={12} /> : <Plus size={12} />}
              {asset ? t('audio.replaceLocalFile') : t('audio.addLocalFile')}
            </button>
          )}
          {asset && (
            confirmId === id ? (
              <div className="flex items-center gap-1">
                <button type="button" className="icon-btn h-8 w-8 text-rose-300" onClick={() => void onRemove(id)} aria-label={t('audio.removeLocalFile')}>
                  <Check size={14} />
                </button>
                <button type="button" className="icon-btn h-8 w-8" onClick={() => setConfirmId(null)} aria-label={t('common.cancel')}>
                  <X size={14} />
                </button>
              </div>
            ) : (
              <button type="button" className="icon-btn h-8 w-8 text-mist/60 hover:text-rose-300" onClick={() => setConfirmId(id)} aria-label={t('audio.removeLocalFile')}>
                <Trash2 size={14} />
              </button>
            )
          )}
        </div>
      </div>
    )
  }

  return (
    <>
    <Modal
      open={open}
      onClose={onClose}
      title={t('audio.libraryTitle')}
      description={t('audio.libraryHint')}
      size="lg"
    >
      <input
        ref={fileRef}
        type="file"
        accept="audio/*,.mp3,.ogg,.m4a,.wav,.aac"
        multiple
        className="hidden"
        onChange={(event) => void onFiles(event.target.files)}
      />

      <section className="rounded-2xl border border-line/70 bg-white/[0.025] p-3 sm:p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0">
            <h3 className="font-display text-lg text-star">{t('audio.personalTracks')}</h3>
            <p className="mt-0.5 text-[11px] leading-relaxed text-mist/60">{t('audio.personalTracksHint')}</p>
          </div>
          <button type="button" className="btn btn-primary btn-sm" onClick={() => onPick(null)} disabled={busyId === 'personal-library'}>
            {busyId === 'personal-library' ? <Loader2 size={12} className="animate-spin" /> : <Plus size={12} />}
            {t('audio.addTrack')}
          </button>
        </div>

        {localTracks.length > 0 ? (
          <div className="mt-3 divide-y divide-line/50">
            {localTracks.map((asset) => (
              <div key={asset.trackId} className="flex min-w-0 items-center gap-2 py-2.5 first:pt-0 last:pb-0">
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[12px] font-medium text-star">{asset.name}</p>
                  <p className="mt-0.5 text-[10px] text-mist/50">{formatBytes(asset.size, language)}</p>
                </div>
                {busyId === asset.trackId ? (
                  <Loader2 size={14} className="animate-spin text-mist/60" />
                ) : (
                  <button type="button" className="icon-btn h-8 w-8 text-mist/55 hover:text-rose-300" onClick={() => setConfirmTrackId(asset.trackId)} aria-label={t('audio.removeLocalFile')}><Trash2 size={13} /></button>
                )}
              </div>
            ))}
          </div>
        ) : (
          <p className="mt-3 rounded-xl border border-dashed border-line/70 px-3 py-4 text-center text-[11px] text-mist/50">{t('audio.noPersonalTracks')}</p>
        )}
      </section>

      <div className="my-4 flex flex-wrap items-center justify-between gap-2 text-[10px] text-mist/55">
        <span>{t('audio.supportedFormats')}</span>
        <span className="chip !py-0.5 !text-[9px]">
          {t('settings.audioStored', { count: assets.length + localTracks.length, size: formatBytes(size, language) })}
        </span>
      </div>

      <details className="rounded-xl border border-line/60 px-3 py-2">
        <summary className="cursor-pointer text-[11px] font-medium text-mist/75">{t('audio.replaceBuiltInTitle')}</summary>
        <p className="mt-2 text-[10px] leading-relaxed text-mist/50">{t('audio.replaceBuiltInHint')}</p>
        <div className="mt-2 max-h-[34vh] overflow-y-auto pr-1">
          <p className="eyebrow mb-1">{t('audio.music')}</p>
          {MUSIC_TRACKS.map((track) =>
            renderSlotRow(track.id, track.title, `${t(`audio.category.${track.category}` as never)} · ${track.file}`),
          )}
          <p className="eyebrow mb-1 mt-5">{t('audio.ambience')}</p>
          {AMBIENCE_LAYERS.map((layer) => renderSlotRow(layer.id, t(layer.nameKey as never), layer.file))}
        </div>
      </details>
    </Modal>
    <Modal
      open={Boolean(confirmTrackId)}
      onClose={() => setConfirmTrackId(null)}
      title={t('audio.deleteTrackTitle')}
      description={t('audio.deleteTrackConfirm')}
      footer={
        <>
          <button type="button" className="btn btn-secondary" onClick={() => setConfirmTrackId(null)}>{t('common.cancel')}</button>
          <button
            type="button"
            className="btn btn-ghost text-rose-200/80"
            onClick={() => confirmTrackId && void onRemove(confirmTrackId, true)}
          >
            <Trash2 size={13} />{t('audio.deleteTrackAction')}
          </button>
        </>
      }
    >
      <p className="rounded-xl border border-line/60 px-3 py-2 text-[12px] text-star">
        {localTracks.find((track) => track.trackId === confirmTrackId)?.name}
      </p>
    </Modal>
    </>
  )
}
