import { useEffect, useRef, useState } from 'react'
import { Check, Loader2, Plus, Trash2, Upload, X } from 'lucide-react'
import { useI18n } from '@/i18n'
import { AMBIENCE_LAYERS, MUSIC_TRACKS } from './catalog'
import { getAudioStorageSize, listAudioAssets, type LocalAudioSummary } from './localLibrary'
import { useAudioStore } from './store'
import { notify } from '@/store/toast'
import { Modal } from '@/components/Modal'
import { formatBytes } from '@/lib/format'

function errorMessage(code: string): 'errors.audioTooLarge' | 'errors.audioType' | 'errors.storageUnavailable' | 'errors.audioLoad' {
  if (code === 'audio-too-large') return 'errors.audioTooLarge'
  if (code === 'audio-type') return 'errors.audioType'
  if (code === 'storage-unavailable') return 'errors.storageUnavailable'
  return 'errors.audioLoad'
}

export function AudioLibraryModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { t, language } = useI18n()
  const localAssetIds = useAudioStore((state) => state.localAssetIds)
  const missing = useAudioStore((state) => state.missing)
  const assignLocalAudio = useAudioStore((state) => state.assignLocalAudio)
  const removeLocalAudio = useAudioStore((state) => state.removeLocalAudio)
  const [assets, setAssets] = useState<LocalAudioSummary[]>([])
  const [size, setSize] = useState(0)
  const [busyId, setBusyId] = useState<string | null>(null)
  const [confirmId, setConfirmId] = useState<string | null>(null)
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

  const onPick = (id: string) => {
    setPendingId(id)
    fileRef.current?.click()
  }

  const onFile = async (file: File | undefined) => {
    if (!file || !pendingId) return
    const id = pendingId
    setBusyId(id)
    try {
      await assignLocalAudio(id, file)
      setAssets(await listAudioAssets())
      setSize(await getAudioStorageSize())
      notify(t('audio.assigned'), 'success')
    } catch (error) {
      const code = error instanceof Error ? error.message : 'audio-load'
      notify(t(errorMessage(code)), 'error')
    } finally {
      setBusyId(null)
      setPendingId(null)
      if (fileRef.current) fileRef.current.value = ''
    }
  }

  const onRemove = async (id: string) => {
    setBusyId(id)
    try {
      await removeLocalAudio(id)
      setAssets(await listAudioAssets())
      setSize(await getAudioStorageSize())
      setConfirmId(null)
      notify(t('audio.removed'))
    } finally {
      setBusyId(null)
    }
  }

  const renderRow = (id: string, title: string, subtitle: string) => {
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
            <span className="icon-btn h-8 w-8">
              <Loader2 size={14} className="animate-spin" />
            </span>
          ) : (
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => onPick(id)}
            >
              {asset ? <Upload size={12} /> : <Plus size={12} />}
              {asset ? t('audio.replaceLocalFile') : t('audio.addLocalFile')}
            </button>
          )}
          {asset &&
            (confirmId === id ? (
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  className="icon-btn h-8 w-8 text-rose-300"
                  onClick={() => void onRemove(id)}
                  aria-label={t('audio.removeLocalFile')}
                >
                  <Check size={14} />
                </button>
                <button
                  type="button"
                  className="icon-btn h-8 w-8"
                  onClick={() => setConfirmId(null)}
                  aria-label={t('common.cancel')}
                >
                  <X size={14} />
                </button>
              </div>
            ) : (
              <button
                type="button"
                className="icon-btn h-8 w-8 text-mist/60 hover:text-rose-300"
                onClick={() => setConfirmId(id)}
                aria-label={t('audio.removeLocalFile')}
                title={t('audio.removeLocalFile')}
              >
                <Trash2 size={14} />
              </button>
            ))}
        </div>
      </div>
    )
  }

  return (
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
        className="hidden"
        onChange={(event) => void onFile(event.target.files?.[0])}
      />

      <div className="mb-4 flex flex-wrap items-center justify-between gap-2 text-[11px] text-mist/70">
        <span>{t('audio.supportedFormats')}</span>
        <span className="chip !py-0.5 !text-[9px]">
          {t('settings.audioStored', {
            count: assets.length,
            size: formatBytes(size, language),
          })}
        </span>
      </div>

      <div className="max-h-[52vh] overflow-y-auto pr-1">
        <p className="eyebrow mb-1">{t('audio.music')}</p>
        {MUSIC_TRACKS.map((track) =>
          renderRow(
            track.id,
            track.title,
            `${t(`audio.category.${track.category}` as never)} · ${track.file}`,
          ),
        )}

        <p className="eyebrow mb-1 mt-5">{t('audio.ambience')}</p>
        {AMBIENCE_LAYERS.map((layer) => {
          return renderRow(
            layer.id,
            t(layer.nameKey as never),
            layer.file,
          )
        })}
      </div>

      <div className="mt-4 flex items-start gap-2 rounded-2xl border border-line/60 bg-white/[0.02] p-3 text-[11px] leading-relaxed text-mist/70">
        <span className="mt-0.5 inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-full border border-line text-[9px]">
          i
        </span>
        {t('audio.audioNote')}
      </div>
    </Modal>
  )
}
