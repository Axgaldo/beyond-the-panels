import { useCallback, useEffect, useId, useRef, useState, type ReactNode } from 'react'
import { Camera, ImagePlus, Loader2, Plus, Save, ScanLine, Sparkles, X } from 'lucide-react'
import { Modal } from '@/components/Modal'
import { useI18n, type MessageKey } from '@/i18n'
import { notify } from '@/store/toast'
import { prepareImage } from '@/watcher/image'
import { autofillComic } from '@/library/autofill'
import { getComicCover, putComic, putComicCover } from './comics'
import {
  ARTIST_ROLES,
  EDITION_FORMATS,
  FORMAT_KEYS,
  ROLE_KEYS,
  createComicId,
  normalizeIsbn,
  type ArtistRole,
  type ComicArtist,
  type ComicEntry,
  type ComicSuggestion,
  type EditionFormat,
} from './types'
import { IsbnScanner } from './IsbnScanner'

/**
 * Add/edit form for a library entry (§20.1, §20.4 Phase A). Autofill is always
 * a suggestion the reader accepts field by field — never a silent write — and
 * the cover photo is the reader's own copy, compressed with the same pipeline
 * as Watcher page photos.
 */

const CONFIDENCE_KEYS: Record<'high' | 'medium' | 'low', MessageKey> = {
  high: 'common.high',
  medium: 'common.medium',
  low: 'common.low',
}

// 16px on phones stops iOS Safari from zooming the page on focus.
const INPUT_CLASS = 'field text-[16px] sm:text-[13px]'
const SELECT_CLASS = 'field field-select text-[16px] sm:text-[13px]'

interface SuggestionRow {
  key: string
  label: string
  value: string
  apply: () => void
}

function FieldLabel({ htmlFor, children }: { htmlFor?: string; children: ReactNode }) {
  return (
    <label htmlFor={htmlFor} className="eyebrow mb-1.5 block text-mist/60">
      {children}
    </label>
  )
}

function FieldHint({ children }: { children: ReactNode }) {
  return <p className="mt-1 text-[10.5px] leading-relaxed text-mist/50">{children}</p>
}

export function ComicForm({
  open,
  entry,
  onClose,
  onSaved,
}: {
  open: boolean
  entry: ComicEntry | null
  onClose: () => void
  onSaved: (entry: ComicEntry) => void
}) {
  const { t } = useI18n()
  const formId = useId()

  const [title, setTitle] = useState('')
  const [year, setYear] = useState('')
  const [artists, setArtists] = useState<ComicArtist[]>([])
  const [publisher, setPublisher] = useState('')
  const [series, setSeries] = useState('')
  const [charactersText, setCharactersText] = useState('')
  const [format, setFormat] = useState<EditionFormat>('single')
  const [isbn, setIsbn] = useState('')
  const [notes, setNotes] = useState('')
  const [originalSeries, setOriginalSeries] = useState('')

  const [coverBlob, setCoverBlob] = useState<Blob | null>(null)
  const [coverMime, setCoverMime] = useState('image/jpeg')
  const [coverPreview, setCoverPreview] = useState<string | null>(null)
  const [coverBusy, setCoverBusy] = useState(false)

  const [suggestion, setSuggestion] = useState<ComicSuggestion | null>(null)
  const [autofilling, setAutofilling] = useState(false)
  const [scannerOpen, setScannerOpen] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const galleryRef = useRef<HTMLInputElement | null>(null)
  const cameraRef = useRef<HTMLInputElement | null>(null)
  const previewRef = useRef<string | null>(null)
  /** The cover already stored for `entry`, re-shown if a new pick is discarded. */
  const existingCoverRef = useRef<Blob | null>(null)
  /** Bumped on every reader pick so a late cover load never overwrites it. */
  const pickRef = useRef(0)
  const openedRef = useRef(false)
  const mountedRef = useRef(true)
  /** Invalidates an in-flight autofill when the form is reseeded. */
  const autofillTokenRef = useRef(0)

  useEffect(() => {
    mountedRef.current = true
    return () => {
      mountedRef.current = false
    }
  }, [])

  const replacePreview = useCallback((url: string | null) => {
    if (previewRef.current && previewRef.current !== url) URL.revokeObjectURL(previewRef.current)
    previewRef.current = url
    setCoverPreview(url)
  }, [])

  // Seed the form only when the modal opens; a re-render (or an entry prop
  // refresh after saving) must never clobber what the reader is typing.
  useEffect(() => {
    if (!open) {
      openedRef.current = false
      replacePreview(null)
      return
    }
    if (openedRef.current) return
    openedRef.current = true

    setTitle(entry?.title ?? '')
    setYear(entry?.year ? String(entry.year) : '')
    setArtists(entry?.artists?.map((artist) => ({ ...artist })) ?? [])
    setPublisher(entry?.publisher ?? '')
    setSeries(entry?.series ?? '')
    setOriginalSeries(entry?.originalSeries ?? '')
    setCharactersText(entry?.characters?.join(', ') ?? '')
    setFormat(entry?.format ?? 'single')
    setIsbn(entry?.isbn ?? '')
    setNotes(entry?.notes ?? '')
    setCoverBlob(null)
    setCoverMime('image/jpeg')
    setCoverBusy(false)
    setSuggestion(null)
    setAutofilling(false)
    autofillTokenRef.current += 1
    setError(null)
    setSaving(false)
    setScannerOpen(false)
    replacePreview(null)

    pickRef.current += 1
    const token = pickRef.current
    existingCoverRef.current = null
    let cancelled = false

    if (entry) {
      void getComicCover(entry.id).then((blob) => {
        if (cancelled || !blob || pickRef.current !== token) return
        existingCoverRef.current = blob
        setCoverMime(blob.type || 'image/jpeg')
        replacePreview(URL.createObjectURL(blob))
      })
    }

    return () => {
      cancelled = true
    }
  }, [open, entry, replacePreview])

  // Object URLs must not outlive the form.
  useEffect(
    () => () => {
      if (previewRef.current) URL.revokeObjectURL(previewRef.current)
      previewRef.current = null
    },
    [],
  )

  const handleFormClose = () => {
    // Escape closes both modals at once; while scanning, the inner one wins.
    if (scannerOpen) {
      setScannerOpen(false)
      return
    }
    onClose()
  }

  const isbnInvalid = isbn.trim().length > 0 && normalizeIsbn(isbn) === ''
  const canAutofill = title.trim().length > 0 || normalizeIsbn(isbn) !== ''

  const artistNames = () => artists.map((artist) => artist.name.trim()).filter(Boolean)

  const runAutofill = async (override?: { isbn?: string }) => {
    // A scan always supersedes a lookup already running; the button does not.
    if (autofilling && !override) return
    const cleanIsbn = normalizeIsbn(override?.isbn ?? isbn)
    const trimmedTitle = title.trim()
    if (!cleanIsbn && !trimmedTitle) return
    const token = autofillTokenRef.current + 1
    autofillTokenRef.current = token
    setAutofilling(true)
    setSuggestion(null)
    try {
      const parsedYear = Number.parseInt(year, 10)
      const result = await autofillComic({
        title: trimmedTitle || undefined,
        authors: artistNames(),
        year: Number.isFinite(parsedYear) ? parsedYear : undefined,
        isbn: cleanIsbn || undefined,
      })
      if (autofillTokenRef.current !== token) return
      setSuggestion(result)
    } catch {
      if (autofillTokenRef.current === token) notify(t('errors.comicLookup'), 'error')
    } finally {
      if (autofillTokenRef.current === token) setAutofilling(false)
    }
  }

  const handleScanDetected = (value: string) => {
    setScannerOpen(false)
    setIsbn(value)
    setError(null)
    void runAutofill({ isbn: value })
  }

  const handleCoverFile = async (file: File | undefined) => {
    if (!file) return
    setCoverBusy(true)
    try {
      const prepared = await prepareImage(file)
      pickRef.current += 1
      setCoverBlob(prepared.blob)
      setCoverMime(prepared.blob.type || 'image/jpeg')
      replacePreview(URL.createObjectURL(prepared.blob))
    } catch {
      notify(t('errors.imageRead'), 'error')
    } finally {
      setCoverBusy(false)
    }
  }

  const clearCover = () => {
    pickRef.current += 1
    setCoverBlob(null)
    const existing = existingCoverRef.current
    // Discarding a new photo returns to the stored cover; it never deletes the
    // stored blob, because the library has no cover-delete path yet.
    if (existing) {
      setCoverMime(existing.type || 'image/jpeg')
      replacePreview(URL.createObjectURL(existing))
      return
    }
    setCoverMime('image/jpeg')
    replacePreview(null)
  }

  const updateArtist = (index: number, patch: Partial<ComicArtist>) => {
    setArtists((current) =>
      current.map((artist, position) => (position === index ? { ...artist, ...patch } : artist)),
    )
  }

  const suggestionRows: SuggestionRow[] = []
  if (suggestion && suggestion.confidence !== 'none') {
    const suggested = suggestion
    if (suggested.title) {
      const value = suggested.title
      suggestionRows.push({
        key: 'title',
        label: t('form.comicTitle'),
        value,
        apply: () => setTitle(value),
      })
    }
    if (suggested.year) {
      const value = suggested.year
      suggestionRows.push({
        key: 'year',
        label: t('form.year'),
        value: String(value),
        apply: () => setYear(String(value)),
      })
    }
    if (suggested.publisher) {
      const value = suggested.publisher
      suggestionRows.push({
        key: 'publisher',
        label: t('form.publisher'),
        value,
        apply: () => setPublisher(value),
      })
    }
    if (suggested.series) {
      const value = suggested.series
      suggestionRows.push({
        key: 'series',
        label: t('form.series'),
        value,
        apply: () => setSeries(value),
      })
    }
    if (suggested.originalSeries) {
      const value = suggested.originalSeries
      suggestionRows.push({
        key: 'originalSeries',
        label: t('form.originalSeries'),
        value,
        apply: () => setOriginalSeries(value),
      })
    }
    if (suggested.characters && suggested.characters.length > 0) {
      const value = suggested.characters.join(', ')
      suggestionRows.push({
        key: 'characters',
        label: t('form.characters'),
        value,
        apply: () => setCharactersText(value),
      })
    }
    if (suggested.format) {
      const value = suggested.format
      suggestionRows.push({
        key: 'format',
        label: t('form.format'),
        value: t(FORMAT_KEYS[value] as MessageKey),
        apply: () => setFormat(value),
      })
    }
  }

  const acceptAll = () => {
    for (const row of suggestionRows) row.apply()
  }

  const save = async () => {
    const trimmedTitle = title.trim()
    if (!trimmedTitle) {
      setError(t('form.titleRequired'))
      return
    }
    const cleanedIsbn = normalizeIsbn(isbn)
    if (isbn.trim() && !cleanedIsbn) {
      setError(t('form.isbnInvalid'))
      return
    }
    const parsedYear = Number.parseInt(year, 10)
    const characters = Array.from(
      new Set(
        charactersText
          .split(',')
          .map((value) => value.trim())
          .filter(Boolean),
      ),
    )
    const next: ComicEntry = {
      id: entry?.id ?? createComicId(),
      title: trimmedTitle,
      year: Number.isFinite(parsedYear) ? parsedYear : undefined,
      artists: artists
        .map((artist) => ({ name: artist.name.trim(), role: artist.role }))
        .filter((artist) => artist.name.length > 0),
      publisher: publisher.trim() || undefined,
      series: series.trim() || undefined,
      characters,
      format,
      isbn: cleanedIsbn || undefined,
      notes: notes.trim() || undefined,
      originalSeries: originalSeries.trim() || undefined,
      createdAt: entry?.createdAt ?? Date.now(),
      updatedAt: Date.now(),
    }

    setSaving(true)
    // Await the queued writes before reporting success: the library refreshes
    // its list and covers as soon as onSaved fires, and a fire-and-forget write
    // would race that read (the entry, or its new cover, would appear stale).
    await putComic(next)
    if (coverBlob) await putComicCover(next.id, coverBlob, coverMime)
    if (!mountedRef.current) return
    setSaving(false)
    setError(null)
    onSaved(next)
  }

  return (
    <>
      <Modal
        open={open}
        onClose={handleFormClose}
        title={entry ? t('form.editComic') : t('form.newComic')}
        size="lg"
        footer={
          <>
            <button type="button" className="btn btn-ghost btn-sm" onClick={handleFormClose}>
              {t('common.cancel')}
            </button>
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={() => void save()}
              disabled={coverBusy || saving}
            >
              {saving ? <Loader2 size={13} className="animate-spin" /> : <Save size={13} />}
              {t('form.saveComic')}
            </button>
          </>
        }
      >
        <div className="space-y-5">
          {/* Autofill: scan or suggest first, then review the rest by hand. */}
          <section className="rounded-2xl border border-line/70 bg-white/[0.018] p-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Sparkles size={14} className="text-comic-yellow" />
                <span className="eyebrow">{t('form.autofill')}</span>
              </div>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => setScannerOpen(true)}
              >
                <ScanLine size={12} />
                {t('form.scanIsbn')}
              </button>
            </div>
            <FieldHint>{t('form.autofillHint')}</FieldHint>

            <div className="mt-3">
              <FieldLabel htmlFor={`${formId}-isbn`}>{t('form.isbn')}</FieldLabel>
              <input
                id={`${formId}-isbn`}
                className={INPUT_CLASS}
                value={isbn}
                inputMode="numeric"
                autoComplete="off"
                spellCheck={false}
                placeholder="978…"
                onChange={(event) => {
                  setIsbn(event.target.value.toUpperCase())
                  setError(null)
                }}
              />
              {isbnInvalid && (
                <p className="mt-1 text-[10.5px] text-rose-200/85">{t('form.isbnInvalid')}</p>
              )}
            </div>

            <button
              type="button"
              className="btn btn-primary btn-sm mt-3 w-full justify-center"
              onClick={() => void runAutofill()}
              disabled={!canAutofill || autofilling}
            >
              {autofilling ? (
                <Loader2 size={12} className="animate-spin" />
              ) : (
                <Sparkles size={12} />
              )}
              {autofilling ? t('form.autofillWorking') : t('form.autofill')}
            </button>

            {suggestion && suggestion.confidence === 'none' && (
              <p className="mt-2 text-[10.5px] leading-relaxed text-mist/55">
                {t('form.autofillNone')}
              </p>
            )}

            {suggestion && suggestion.confidence !== 'none' && (
              <div className="mt-3 rounded-xl border border-comic-yellow/25 bg-comic-yellow/[0.04] p-2.5">
                <div className="flex items-start justify-between gap-2">
                  <p className="min-w-0 text-[10.5px] text-mist/65">
                    {t('form.autofillSource', { source: suggestion.source })}
                  </p>
                  <span className="chip shrink-0">
                    {t(CONFIDENCE_KEYS[suggestion.confidence])}
                  </span>
                </div>
                {suggestionRows.length > 0 && (
                  <>
                    <ul className="mt-2 divide-y divide-line/50">
                      {suggestionRows.map((row) => (
                        <li key={row.key} className="flex items-start justify-between gap-2 py-1.5">
                          <div className="min-w-0">
                            <p className="eyebrow text-[8.5px] text-mist/45">{row.label}</p>
                            <p className="mt-0.5 break-words text-[12px] text-star">{row.value}</p>
                          </div>
                          <button
                            type="button"
                            className="btn btn-ghost btn-sm shrink-0"
                            onClick={row.apply}
                          >
                            {t('form.acceptSuggestion')}
                          </button>
                        </li>
                      ))}
                    </ul>
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm mt-2 w-full justify-center"
                      onClick={acceptAll}
                    >
                      {t('form.acceptAll')}
                    </button>
                  </>
                )}
              </div>
            )}
          </section>

          <div className="grid gap-3 sm:grid-cols-[1fr_100px]">
            <div>
              <FieldLabel htmlFor={`${formId}-title`}>{t('form.comicTitle')}</FieldLabel>
              <input
                id={`${formId}-title`}
                className={INPUT_CLASS}
                value={title}
                onChange={(event) => {
                  setTitle(event.target.value)
                  setError(null)
                }}
              />
            </div>
            <div>
              <FieldLabel htmlFor={`${formId}-year`}>{t('form.year')}</FieldLabel>
              <input
                id={`${formId}-year`}
                className={INPUT_CLASS}
                value={year}
                inputMode="numeric"
                placeholder="2024"
                onChange={(event) =>
                  setYear(event.target.value.replace(/[^\d]/g, '').slice(0, 4))
                }
              />
            </div>
          </div>

          <div>
            <FieldLabel>{t('form.artists')}</FieldLabel>
            <div className="space-y-2">
              {artists.map((artist, index) => (
                <div key={index} className="flex items-center gap-2">
                  <input
                    className={`${INPUT_CLASS} min-w-0 flex-1`}
                    value={artist.name}
                    placeholder={t('form.artistName')}
                    aria-label={t('form.artistName')}
                    onChange={(event) => updateArtist(index, { name: event.target.value })}
                  />
                  <select
                    className={`${SELECT_CLASS} w-[6.75rem] shrink-0 sm:w-32`}
                    value={artist.role}
                    aria-label={t('form.artistRole')}
                    onChange={(event) =>
                      updateArtist(index, { role: event.target.value as ArtistRole })
                    }
                  >
                    {ARTIST_ROLES.map((role) => (
                      <option key={role} value={role}>
                        {t(ROLE_KEYS[role] as MessageKey)}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    className="icon-btn h-9 w-9 shrink-0"
                    onClick={() =>
                      setArtists((current) => current.filter((_, position) => position !== index))
                    }
                    aria-label={t('common.remove')}
                  >
                    <X size={14} />
                  </button>
                </div>
              ))}
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={() => setArtists((current) => [...current, { name: '', role: 'writer' }])}
              >
                <Plus size={12} />
                {t('form.addArtist')}
              </button>
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <FieldLabel htmlFor={`${formId}-publisher`}>{t('form.publisher')}</FieldLabel>
              <input
                id={`${formId}-publisher`}
                className={INPUT_CLASS}
                value={publisher}
                onChange={(event) => setPublisher(event.target.value)}
              />
            </div>
            <div>
              <FieldLabel htmlFor={`${formId}-series`}>{t('form.series')}</FieldLabel>
              <input
                id={`${formId}-series`}
                className={INPUT_CLASS}
                value={series}
                onChange={(event) => setSeries(event.target.value)}
              />
            </div>
            <div>
              <FieldLabel htmlFor={`${formId}-original-series`}>{t('form.originalSeries')}</FieldLabel>
              <input
                id={`${formId}-original-series`}
                className={INPUT_CLASS}
                value={originalSeries}
                onChange={(event) => setOriginalSeries(event.target.value)}
              />
              <FieldHint>{t('form.originalSeriesHint')}</FieldHint>
            </div>
          </div>

          <div>
            <FieldLabel htmlFor={`${formId}-characters`}>{t('form.characters')}</FieldLabel>
            <input
              id={`${formId}-characters`}
              className={INPUT_CLASS}
              value={charactersText}
              onChange={(event) => setCharactersText(event.target.value)}
            />
            <FieldHint>{t('form.charactersHint')}</FieldHint>
          </div>

          <div>
            <FieldLabel htmlFor={`${formId}-format`}>{t('form.format')}</FieldLabel>
            <select
              id={`${formId}-format`}
              className={SELECT_CLASS}
              value={format}
              onChange={(event) => setFormat(event.target.value as EditionFormat)}
            >
              {EDITION_FORMATS.map((value) => (
                <option key={value} value={value}>
                  {t(FORMAT_KEYS[value] as MessageKey)}
                </option>
              ))}
            </select>
          </div>

          <div>
            <FieldLabel htmlFor={`${formId}-notes`}>{t('form.notes')}</FieldLabel>
            <textarea
              id={`${formId}-notes`}
              className={`${INPUT_CLASS} min-h-[76px] resize-y`}
              value={notes}
              onChange={(event) => setNotes(event.target.value)}
            />
            <FieldHint>{t('form.notesHint')}</FieldHint>
          </div>

          <div>
            <FieldLabel>{t('form.cover')}</FieldLabel>
            <div className="flex items-start gap-3">
              <div className="h-28 w-20 shrink-0 overflow-hidden rounded-lg border border-line/70 bg-black/30">
                {coverPreview ? (
                  <img src={coverPreview} alt={t('form.cover')} className="h-full w-full object-cover" />
                ) : (
                  <div className="flex h-full items-center justify-center text-mist/25">
                    <ImagePlus size={18} />
                  </div>
                )}
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={() => galleryRef.current?.click()}
                    disabled={coverBusy}
                  >
                    <ImagePlus size={12} />
                    {t('form.chooseCover')}
                  </button>
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={() => cameraRef.current?.click()}
                    disabled={coverBusy}
                  >
                    <Camera size={12} />
                    {t('form.takeCover')}
                  </button>
                </div>
                <p className="mt-2 text-[10.5px] leading-relaxed text-mist/50">
                  {coverBusy ? t('common.loading') : t('form.coverHint')}
                </p>
                {coverBlob && !coverBusy && (
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm mt-1 -ml-1.5"
                    onClick={clearCover}
                  >
                    <X size={11} />
                    {t('common.remove')}
                  </button>
                )}
              </div>
            </div>
            <input
              ref={galleryRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(event) => {
                void handleCoverFile(event.target.files?.[0])
                event.target.value = ''
              }}
            />
            <input
              ref={cameraRef}
              type="file"
              accept="image/*"
              capture="environment"
              className="hidden"
              onChange={(event) => {
                void handleCoverFile(event.target.files?.[0])
                event.target.value = ''
              }}
            />
          </div>

          {error && <p className="text-[11.5px] text-rose-200/90">{error}</p>}
        </div>
      </Modal>

      <IsbnScanner
        open={scannerOpen}
        onDetected={handleScanDetected}
        onClose={() => setScannerOpen(false)}
      />
    </>
  )
}
