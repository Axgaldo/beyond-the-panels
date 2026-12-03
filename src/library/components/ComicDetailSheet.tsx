import { useState, type ReactNode } from 'react'
import { BookOpenText, MessagesSquare, Pencil, Trash2 } from 'lucide-react'
import { useI18n, type MessageKey } from '@/i18n'
import { Modal } from '@/components/Modal'
import { FORMAT_KEYS, ROLE_KEYS, type ComicEntry } from '@/library/types'

function DetailRow({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex gap-3 border-b border-line/40 py-1.5 last:border-0">
      <dt className="w-24 shrink-0 pt-0.5 text-[9px] font-semibold uppercase tracking-[0.12em] text-mist/45">
        {label}
      </dt>
      <dd className="min-w-0 flex-1 text-[12px] leading-relaxed text-mist">{children}</dd>
    </div>
  )
}

/**
 * One comic's ficha. The delete confirmation intentionally replaces the detail
 * sheet instead of stacking on top of it: two open Modals both listen for
 * Escape on `document`, so a stacked pair would close together.
 */
export function ComicDetailSheet({
  comic,
  coverUrl,
  onClose,
  onAsk,
  onEdit,
  onDelete,
}: {
  comic: ComicEntry
  coverUrl?: string
  onClose: () => void
  onAsk: () => void
  onEdit: () => void
  onDelete: () => void
}) {
  const { t } = useI18n()
  const [confirming, setConfirming] = useState(false)
  const formatLabel = t(FORMAT_KEYS[comic.format] as MessageKey)

  return (
    <>
      <Modal open={!confirming} onClose={onClose} title={t('library.details')} size="lg">
        <div className="grid gap-5 sm:grid-cols-[minmax(0,190px)_minmax(0,1fr)]">
          <div className="mx-auto w-full max-w-[190px] sm:max-w-none">
            {coverUrl ? (
              <img
                src={coverUrl}
                alt={t('library.coverAlt', { title: comic.title })}
                className="max-h-[46vh] w-full rounded-xl border border-line/60 object-cover sm:max-h-[52vh]"
              />
            ) : (
              <div className="flex aspect-[2/3] w-full flex-col items-center justify-center gap-2 rounded-xl border border-line/60 bg-black/25 px-3 text-center text-mist/35">
                <BookOpenText size={26} />
                <span className="text-[9px] uppercase tracking-[0.12em]">{t('library.noCover')}</span>
              </div>
            )}
          </div>

          <div className="min-w-0">
            <h2 className="font-display text-[clamp(1.4rem,3vw,2rem)] leading-tight text-star">
              {comic.title}
            </h2>
            <div className="mt-2 flex flex-wrap items-center gap-1.5">
              <span className="chip chip-amber">{formatLabel}</span>
              {comic.year ? <span className="chip tabular-nums">{comic.year}</span> : null}
            </div>

            <dl className="mt-3">
              {comic.publisher ? (
                <DetailRow label={t('form.publisher')}>{comic.publisher}</DetailRow>
              ) : null}
              {comic.series ? <DetailRow label={t('form.series')}>{comic.series}</DetailRow> : null}
              {comic.originalSeries ? (
                <DetailRow label={t('library.originalSeries')}>{comic.originalSeries}</DetailRow>
              ) : null}
              {comic.isbn ? (
                <DetailRow label={t('library.isbn')}>
                  <span className="tabular-nums">{comic.isbn}</span>
                </DetailRow>
              ) : null}
              {comic.characters.length > 0 ? (
                <DetailRow label={t('form.characters')}>
                  <span className="flex flex-wrap gap-1">
                    {comic.characters.map((character) => (
                      <span key={character} className="chip">
                        {character}
                      </span>
                    ))}
                  </span>
                </DetailRow>
              ) : null}
              {comic.artists.length > 0 ? (
                <DetailRow label={t('form.artists')}>
                  {comic.artists
                    .map((artist) => `${artist.name} (${t(ROLE_KEYS[artist.role] as MessageKey)})`)
                    .join(' · ')}
                </DetailRow>
              ) : null}
            </dl>

            {comic.notes ? (
              <p className="mt-4 whitespace-pre-wrap rounded-xl border border-line/60 bg-black/20 px-3 py-2.5 text-[12px] italic leading-relaxed text-mist/80">
                {comic.notes}
              </p>
            ) : null}

            <div className="mt-5 flex flex-wrap items-center gap-2 border-t border-line/50 pt-4">
              <button type="button" className="btn btn-primary" onClick={onAsk}>
                <MessagesSquare size={13} />
                {t('library.askWatcher')}
              </button>
              <button type="button" className="btn btn-secondary" onClick={onEdit}>
                <Pencil size={13} />
                {t('library.edit')}
              </button>
              <button
                type="button"
                className="btn btn-ghost ml-auto text-rose-200/80"
                onClick={() => setConfirming(true)}
              >
                <Trash2 size={13} />
                {t('library.delete')}
              </button>
            </div>
            <p className="mt-2 text-[10px] leading-relaxed text-mist/45">{t('library.askWatcherHint')}</p>
          </div>
        </div>
      </Modal>

      <Modal
        open={confirming}
        onClose={() => setConfirming(false)}
        title={t('library.deleteTitle')}
        size="sm"
        footer={
          <>
            <button type="button" className="btn btn-secondary" onClick={() => setConfirming(false)}>
              {t('common.cancel')}
            </button>
            <button type="button" className="btn btn-danger" onClick={onDelete}>
              <Trash2 size={13} />
              {t('library.delete')}
            </button>
          </>
        }
      >
        <p className="text-[12px] leading-relaxed text-mist/85">{t('library.deleteBody')}</p>
      </Modal>
    </>
  )
}
