import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { BookOpenText, LayoutGrid, List, Loader2, Plus, Search, SearchX } from 'lucide-react'
import { useI18n, type MessageKey } from '@/i18n'
import { notify } from '@/store/toast'
import { signedInUser } from '@/store/auth'
import { deleteComicFromCloud, pushComicToCloud } from '@/library/cloud'
import { ComicForm } from '@/library/ComicForm'
import { deleteComic, getComicCover, listComics } from '@/library/comics'
import { EDITION_FORMATS, FORMAT_KEYS, type ComicEntry } from '@/library/types'
import { ComicDetailSheet } from '@/library/components/ComicDetailSheet'

type ViewMode = 'grid' | 'list'

/** Accent- and punctuation-insensitive key so "arana" finds "Araña". */
function matchKey(value: string): string {
  return value
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '')
}

function sameLabel(a: string, b: string): boolean {
  return a.toLocaleLowerCase('es') === b.toLocaleLowerCase('es')
}

/** Unique, trimmed, case-insensitively deduped values, sorted in Spanish. */
function uniqueLabels(values: Array<string | undefined>): string[] {
  const seen = new Map<string, string>()
  for (const value of values) {
    const trimmed = value?.trim()
    if (!trimmed) continue
    const key = trimmed.toLocaleLowerCase('es')
    if (!seen.has(key)) seen.set(key, trimmed)
  }
  return [...seen.values()].sort((a, b) => a.localeCompare(b, 'es'))
}

export default function LibraryPage() {
  const { t } = useI18n()
  const navigate = useNavigate()

  const [comics, setComics] = useState<ComicEntry[]>([])
  const [loading, setLoading] = useState(true)
  const [coverUrls, setCoverUrls] = useState<Record<string, string>>({})

  const [view, setView] = useState<ViewMode>('grid')
  const [query, setQuery] = useState('')
  const [artistFilter, setArtistFilter] = useState('')
  const [formatFilter, setFormatFilter] = useState('')
  const [seriesFilter, setSeriesFilter] = useState('')
  const [characterFilter, setCharacterFilter] = useState('')

  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [formOpen, setFormOpen] = useState(false)
  const [formEntry, setFormEntry] = useState<ComicEntry | null>(null)

  const mountedRef = useRef(true)
  const coverUrlsRef = useRef(new Map<string, string>())
  const requestedCoversRef = useRef(new Set<string>())

  const refresh = useCallback(async () => {
    const entries = await listComics()
    if (!mountedRef.current) return
    setComics(entries)
    setLoading(false)
  }, [])

  useEffect(() => {
    mountedRef.current = true
    void refresh()
    return () => {
      mountedRef.current = false
    }
  }, [refresh])

  // Covers are stored separately from entries: fetch each once, hand it to an
  // object URL, and revoke every URL when the page goes away.
  useEffect(() => {
    const pending = comics.filter((comic) => !requestedCoversRef.current.has(comic.id))
    if (pending.length === 0) return
    let active = true
    for (const comic of pending) requestedCoversRef.current.add(comic.id)
    void (async () => {
      const loaded: Record<string, string> = {}
      for (const comic of pending) {
        const blob = await getComicCover(comic.id)
        if (!active) return
        if (!blob) continue
        const url = URL.createObjectURL(blob)
        coverUrlsRef.current.set(comic.id, url)
        loaded[comic.id] = url
      }
      if (Object.keys(loaded).length > 0) {
        setCoverUrls((current) => ({ ...current, ...loaded }))
      }
    })()
    return () => {
      active = false
    }
  }, [comics])

  useEffect(
    () => () => {
      for (const url of coverUrlsRef.current.values()) URL.revokeObjectURL(url)
      coverUrlsRef.current.clear()
      requestedCoversRef.current.clear()
    },
    [],
  )

  const forgetCover = useCallback((id: string) => {
    const url = coverUrlsRef.current.get(id)
    if (url) URL.revokeObjectURL(url)
    coverUrlsRef.current.delete(id)
    requestedCoversRef.current.delete(id)
    setCoverUrls((current) => {
      if (!(id in current)) return current
      const next = { ...current }
      delete next[id]
      return next
    })
  }, [])

  const artistOptions = useMemo(
    () => uniqueLabels(comics.flatMap((comic) => comic.artists.map((artist) => artist.name))),
    [comics],
  )
  const seriesOptions = useMemo(() => uniqueLabels(comics.map((comic) => comic.series)), [comics])
  const characterOptions = useMemo(
    () => uniqueLabels(comics.flatMap((comic) => comic.characters)),
    [comics],
  )
  const formatOptions = useMemo(
    () => EDITION_FORMATS.filter((format) => comics.some((comic) => comic.format === format)),
    [comics],
  )

  const filtered = useMemo(() => {
    const needle = matchKey(query)
    return comics.filter((comic) => {
      if (formatFilter && comic.format !== formatFilter) return false
      if (artistFilter && !comic.artists.some((artist) => sameLabel(artist.name, artistFilter))) {
        return false
      }
      if (seriesFilter && !sameLabel(comic.series ?? '', seriesFilter)) return false
      if (characterFilter && !comic.characters.some((name) => sameLabel(name, characterFilter))) {
        return false
      }
      if (!needle) return true
      const haystack = [
        comic.title,
        comic.series ?? '',
        comic.publisher ?? '',
        comic.originalSeries ?? '',
        ...comic.artists.map((artist) => artist.name),
        ...comic.characters,
      ]
      return matchKey(haystack.join(' ')).includes(needle)
    })
  }, [comics, query, artistFilter, formatFilter, seriesFilter, characterFilter])

  const selected = selectedId ? comics.find((comic) => comic.id === selectedId) ?? null : null

  const formatLabel = (entry: ComicEntry) => t(FORMAT_KEYS[entry.format] as MessageKey)

  const openCreate = () => {
    setFormEntry(null)
    setFormOpen(true)
  }

  const openEdit = (comic: ComicEntry) => {
    setSelectedId(null)
    setFormEntry(comic)
    setFormOpen(true)
  }

  const handleSaved = (entry: ComicEntry) => {
    setFormOpen(false)
    setFormEntry(null)
    // The cover may have been replaced with the edit; drop the cached URL so it
    // is fetched again when the list reloads.
    forgetCover(entry.id)
    void refresh()
    // With an account, mirror the save to the cloud (best effort).
    if (signedInUser()) void pushComicToCloud(entry).catch(() => undefined)
  }

  const askWatcher = () => {
    if (!selectedId) return
    const id = selectedId
    setSelectedId(null)
    navigate(`/watcher?comic=${encodeURIComponent(id)}`)
  }

  const removeSelected = () => {
    if (!selectedId) return
    const id = selectedId
    setSelectedId(null)
    forgetCover(id)
    void (async () => {
      await deleteComic(id)
      notify(t('library.deleted'))
      await refresh()
      if (signedInUser()) void deleteComicFromCloud(id).catch(() => undefined)
    })()
  }

  const toggleClass = (active: boolean) =>
    `icon-btn h-9 w-9 ${
      active ? 'border-comic-yellow/35 bg-comic-yellow/15 text-comic-yellow' : 'border-transparent'
    }`

  const countLabel =
    filtered.length === 1 ? t('library.resultsOne') : t('library.resultsCount', { count: filtered.length })

  const coverFor = (comic: ComicEntry) => coverUrls[comic.id]

  return (
    <div className="mx-auto max-w-6xl pb-5">
      <header className="mb-4 flex flex-wrap items-end justify-between gap-3 px-1 sm:mb-5">
        <div className="min-w-0">
          <p className="eyebrow eyebrow-cyan">{t('library.subtitle')}</p>
          <h1 className="mt-1.5 font-display text-[clamp(2rem,5vw,3rem)] leading-none text-star">
            {t('library.title')}
          </h1>
        </div>
        <button type="button" className="btn btn-primary" onClick={openCreate}>
          <Plus size={14} />
          {t('library.add')}
        </button>
      </header>

      {comics.length > 0 && (
        <section className="panel mb-4 space-y-2.5 p-2.5" aria-label={t('library.title')}>
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative min-w-0 flex-1 basis-48">
              <Search
                size={14}
                className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-mist/40"
                aria-hidden="true"
              />
              <input
                type="search"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder={t('library.search')}
                aria-label={t('library.search')}
                className="field !pl-9"
              />
            </div>
            <div className="flex items-center gap-1">
              <button
                type="button"
                className={toggleClass(view === 'grid')}
                onClick={() => setView('grid')}
                aria-pressed={view === 'grid'}
                aria-label={t('library.viewGrid')}
                title={t('library.viewGrid')}
              >
                <LayoutGrid size={15} />
              </button>
              <button
                type="button"
                className={toggleClass(view === 'list')}
                onClick={() => setView('list')}
                aria-pressed={view === 'list'}
                aria-label={t('library.viewList')}
                title={t('library.viewList')}
              >
                <List size={15} />
              </button>
            </div>
            <span className="chip" aria-live="polite">
              {countLabel}
            </span>
          </div>

          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            <select
              value={artistFilter}
              onChange={(event) => setArtistFilter(event.target.value)}
              aria-label={t('library.filterArtist')}
              title={t('library.filterArtist')}
              className="field field-select !min-h-9 !py-1.5 !text-[16px] sm:!text-[11px]"
            >
              <option value="">{t('library.filterAll')}</option>
              {artistOptions.map((name) => (
                <option key={name} value={name}>
                  {name}
                </option>
              ))}
            </select>
            <select
              value={formatFilter}
              onChange={(event) => setFormatFilter(event.target.value)}
              aria-label={t('library.filterFormat')}
              title={t('library.filterFormat')}
              className="field field-select !min-h-9 !py-1.5 !text-[16px] sm:!text-[11px]"
            >
              <option value="">{t('library.filterAll')}</option>
              {formatOptions.map((format) => (
                <option key={format} value={format}>
                  {t(FORMAT_KEYS[format] as MessageKey)}
                </option>
              ))}
            </select>
            <select
              value={seriesFilter}
              onChange={(event) => setSeriesFilter(event.target.value)}
              aria-label={t('library.filterSeries')}
              title={t('library.filterSeries')}
              className="field field-select !min-h-9 !py-1.5 !text-[16px] sm:!text-[11px]"
            >
              <option value="">{t('library.filterAll')}</option>
              {seriesOptions.map((name) => (
                <option key={name} value={name}>
                  {name}
                </option>
              ))}
            </select>
            <select
              value={characterFilter}
              onChange={(event) => setCharacterFilter(event.target.value)}
              aria-label={t('library.filterCharacter')}
              title={t('library.filterCharacter')}
              className="field field-select !min-h-9 !py-1.5 !text-[16px] sm:!text-[11px]"
            >
              <option value="">{t('library.filterAll')}</option>
              {characterOptions.map((name) => (
                <option key={name} value={name}>
                  {name}
                </option>
              ))}
            </select>
          </div>
        </section>
      )}

      {loading ? (
        <div className="panel flex items-center justify-center gap-2 py-14 text-mist/60" aria-live="polite">
          <Loader2 size={16} className="animate-spin" />
          <span className="text-[12px]">{t('common.loading')}</span>
        </div>
      ) : comics.length === 0 ? (
        <div className="panel flex flex-col items-center gap-3 px-5 py-14 text-center">
          <BookOpenText size={30} className="text-mist/30" />
          <p className="max-w-sm text-[12px] leading-relaxed text-mist/70">{t('library.empty')}</p>
          <button type="button" className="btn btn-primary" onClick={openCreate}>
            <Plus size={14} />
            {t('library.add')}
          </button>
        </div>
      ) : filtered.length === 0 ? (
        <div className="panel flex flex-col items-center gap-2 px-5 py-12 text-center">
          <SearchX size={26} className="text-mist/30" />
          <p className="text-[12px] text-mist/70">{t('library.noResults')}</p>
        </div>
      ) : view === 'grid' ? (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
          {filtered.map((comic) => (
            <button
              key={comic.id}
              type="button"
              onClick={() => setSelectedId(comic.id)}
              className="panel panel-interactive w-full cursor-pointer overflow-hidden text-left"
            >
              <span className="block aspect-[2/3] overflow-hidden bg-black/25">
                {coverFor(comic) ? (
                  <img
                    src={coverFor(comic)}
                    alt={t('library.coverAlt', { title: comic.title })}
                    loading="lazy"
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <span className="flex h-full w-full flex-col items-center justify-center gap-1.5 px-2 text-center text-mist/30">
                    <BookOpenText size={22} />
                    <span className="text-[9px] uppercase tracking-[0.12em]">{t('library.noCover')}</span>
                  </span>
                )}
              </span>
              <span className="block p-2.5">
                <span className="block truncate text-[12px] font-semibold text-star">{comic.title}</span>
                <span className="mt-1 flex items-center justify-between gap-1.5">
                  <span className="text-[10px] tabular-nums text-mist/50">{comic.year ?? ''}</span>
                  <span className="chip !py-0.5 !text-[8.5px]">{formatLabel(comic)}</span>
                </span>
              </span>
            </button>
          ))}
        </div>
      ) : (
        <ul className="space-y-2">
          {filtered.map((comic) => (
            <li key={comic.id}>
              <button
                type="button"
                onClick={() => setSelectedId(comic.id)}
                className="panel panel-interactive flex w-full items-center gap-3 p-2.5 text-left"
              >
                <span className="flex h-16 w-11 shrink-0 items-center justify-center overflow-hidden rounded border border-line/50 bg-black/25 text-mist/30">
                  {coverFor(comic) ? (
                    <img
                      src={coverFor(comic)}
                      alt={t('library.coverAlt', { title: comic.title })}
                      loading="lazy"
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <BookOpenText size={15} />
                  )}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[12.5px] font-semibold text-star">{comic.title}</span>
                  {comic.series ? (
                    <span className="block truncate text-[10.5px] text-mist/55">{comic.series}</span>
                  ) : null}
                  {comic.artists.length > 0 ? (
                    <span className="mt-0.5 block truncate text-[10px] text-mist/60">
                      {comic.artists.map((artist) => artist.name).join(', ')}
                    </span>
                  ) : null}
                </span>
                <span className="flex shrink-0 flex-col items-end gap-1">
                  {comic.year ? (
                    <span className="text-[10px] tabular-nums text-mist/50">{comic.year}</span>
                  ) : null}
                  <span className="chip !py-0.5 !text-[8.5px]">{formatLabel(comic)}</span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}

      {selected && (
        <ComicDetailSheet
          key={selected.id}
          comic={selected}
          coverUrl={coverFor(selected)}
          onClose={() => setSelectedId(null)}
          onAsk={askWatcher}
          onEdit={() => openEdit(selected)}
          onDelete={removeSelected}
        />
      )}

      <ComicForm
        open={formOpen}
        entry={formEntry}
        onClose={() => setFormOpen(false)}
        onSaved={handleSaved}
      />
    </div>
  )
}
