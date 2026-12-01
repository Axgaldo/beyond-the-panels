import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  AlertCircle,
  ArrowRight,
  Camera,
  Check,
  ChevronRight,
  ImagePlus,
  Languages,
  Loader2,
  Plus,
  RefreshCcw,
  ScanText,
  Sparkles,
  Trash2,
  Upload,
  X,
} from 'lucide-react'
import {
  LANGUAGE_NAMES,
  TRANSLATION_LANGUAGES,
  type TranslationLanguage,
  type TranslationResult,
  type UsageEstimate,
} from '@shared/types'
import { useI18n } from '@/i18n'
import { PageHeader } from '@/components/PageHeader'
import { Modal } from '@/components/Modal'
import { ReadingContextBar } from '@/watcher/components/ReadingContextBar'
import { TranslationView } from '@/watcher/components/TranslationView'
import { prepareImage, savePageImage } from '@/watcher/image'
import {
  getCachedTranslation,
  putCachedTranslation,
} from '@/watcher/translationCache'
import { translatePage } from '@/watcher/api'
import { watcherErrorCode, watcherErrorKey } from '@/watcher/errors'
import { useHandoffStore } from '@/watcher/handoff'
import { useActiveSession, useSessionStore, sessionGlossaryHash } from '@/store/sessions'
import { usePrefsStore } from '@/store/prefs'
import { useUsageStore } from '@/store/usage'
import { notify } from '@/store/toast'

const MAX_PAGES = 8

type ItemStatus = 'ready' | 'translating' | 'done' | 'error'

interface QueueItem {
  localId: string
  imageId: string
  dataUrl: string
  previewUrl: string
  status: ItemStatus
  result?: TranslationResult
  usage?: UsageEstimate
  cached?: boolean
  errorKey?: ReturnType<typeof watcherErrorKey>
  errorCode?: string
}

function statusChipClass(status: ItemStatus): string {
  if (status === 'done') return 'chip chip-cyan !py-0.5 !text-[8px]'
  if (status === 'error') return 'chip chip-rose !py-0.5 !text-[8px]'
  if (status === 'translating') return 'chip chip-violet !py-0.5 !text-[8px]'
  return 'chip !py-0.5 !text-[8px]'
}

export default function QuickTranslatePage() {
  const { t } = useI18n()
  const navigate = useNavigate()
  const fileInputRef = useRef<HTMLInputElement | null>(null)
  const cameraInputRef = useRef<HTMLInputElement | null>(null)
  const queueRef = useRef<QueueItem[]>([])

  const session = useActiveSession()
  const sessions = useSessionStore((state) => state.sessions)
  const setActive = useSessionStore((state) => state.setActive)
  const mergeTranslation = useSessionStore((state) => state.mergeTranslation)
  const removeGlossaryEntry = useSessionStore((state) => state.removeGlossaryEntry)
  const removeCharacter = useSessionStore((state) => state.removeCharacter)
  const defaultTarget = usePrefsStore((state) => state.defaultTargetLanguage)
  const defaultReveal = usePrefsStore((state) => state.defaultRevealLevel)
  const recordUsage = useUsageStore((state) => state.record)
  const setHandoff = useHandoffStore((state) => state.setHandoff)

  const [queue, setQueue] = useState<QueueItem[]>([])
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [targetLanguage, setTargetLanguage] = useState<TranslationLanguage>(defaultTarget)
  const [sourceLanguage, setSourceLanguage] = useState<'auto' | TranslationLanguage>('auto')
  const [processing, setProcessing] = useState(false)
  const [dragging, setDragging] = useState(false)
  const [clearOpen, setClearOpen] = useState(false)

  queueRef.current = queue

  useEffect(() => {
    return () => {
      for (const item of queueRef.current) URL.revokeObjectURL(item.previewUrl)
    }
  }, [])

  const ensureSession = () => {
    const state = useSessionStore.getState()
    const active = state.sessions.find((candidate) => candidate.id === state.activeSessionId)
    return active ?? state.ensureSession(defaultReveal, t('reading.unnamed'))
  }

  const updateItem = (localId: string, patch: Partial<QueueItem>) => {
    setQueue((current) =>
      current.map((item) => (item.localId === localId ? { ...item, ...patch } : item)),
    )
  }

  const addFiles = async (files: FileList | File[]) => {
    const list = Array.from(files).filter((file) => file.type.startsWith('image/'))
    if (list.length === 0) return

    const remaining = MAX_PAGES - queue.length
    if (remaining <= 0) {
      notify(t('errors.imageTooMany'), 'error')
      return
    }
    if (list.length > remaining) notify(t('errors.imageTooMany'), 'error')

    ensureSession()

    for (const file of list.slice(0, remaining)) {
      try {
        const prepared = await prepareImage(file)
        await savePageImage(prepared)
        const item: QueueItem = {
          localId: `${prepared.id}-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
          imageId: prepared.id,
          dataUrl: prepared.dataUrl,
          previewUrl: URL.createObjectURL(prepared.blob),
          status: 'ready',
        }
        setQueue((current) => [...current, item])
        setSelectedId((current) => current ?? item.localId)
      } catch {
        notify(t('errors.imageRead'), 'error')
      }
    }
  }

  const removeItem = (localId: string) => {
    const item = queue.find((candidate) => candidate.localId === localId)
    if (item) URL.revokeObjectURL(item.previewUrl)
    setQueue((current) => current.filter((candidate) => candidate.localId !== localId))
    if (selectedId === localId) {
      const next = queue.find((candidate) => candidate.localId !== localId)
      setSelectedId(next?.localId ?? null)
    }
  }

  const clearQueue = () => {
    for (const item of queue) URL.revokeObjectURL(item.previewUrl)
    setQueue([])
    setSelectedId(null)
    setProcessing(false)
    setClearOpen(false)
  }

  const translateAll = async () => {
    if (processing) return
    const pending = queue.filter((item) => item.status === 'ready' || item.status === 'error')
    if (pending.length === 0) return

    const sessionState = ensureSession()
    setProcessing(true)

    for (const pendingItem of pending) {
      const live = queueRef.current.find((item) => item.localId === pendingItem.localId)
      if (!live || live.status === 'done') continue
      setSelectedId(live.localId)
      updateItem(live.localId, { status: 'translating', errorCode: undefined, errorKey: undefined })

      try {
        const currentSession =
          useSessionStore.getState().sessions.find((candidate) => candidate.id === sessionState.id) ??
          sessionState
        const glossaryKey = sessionGlossaryHash(currentSession)
        const cached = await getCachedTranslation(live.imageId, targetLanguage)

        if (cached) {
          updateItem(live.localId, {
            status: 'done',
            result: cached.result,
            usage: cached.usage,
            cached: true,
          })
          mergeTranslation(sessionState.id, cached.result)
          continue
        }

        const response = await translatePage({
          image: live.dataUrl,
          targetLanguage,
          sourceLanguage: sourceLanguage === 'auto' ? undefined : LANGUAGE_NAMES[sourceLanguage],
          pageHint: currentSession.pageCount + 1,
          // Quick Translate is translation-only: do not send facts or a
          // confirmed position the model does not need.
          session: { ...currentSession, confirmed: {}, facts: [] },
        })

        await putCachedTranslation({
          imageId: live.imageId,
          language: targetLanguage,
          glossaryKey,
          result: response.result,
          usage: response.usage,
        })
        updateItem(live.localId, {
          status: 'done',
          result: response.result,
          usage: response.usage,
          cached: false,
        })
        mergeTranslation(sessionState.id, response.result)
        recordUsage(response.usage)
      } catch (error) {
        updateItem(live.localId, {
          status: 'error',
          errorKey: watcherErrorKey(error),
          errorCode: watcherErrorCode(error),
        })
        break
      }
    }

    setProcessing(false)
  }

  const translateAnother = () => {
    clearQueue()
    fileInputRef.current?.click()
  }

  const askAboutPage = (item: QueueItem) => {
    if (!item.result || !item.imageId) return
    const sessionState = ensureSession()
    setHandoff({
      sessionId: sessionState.id,
      imageId: item.imageId,
      translation: item.result,
    })
    navigate('/watcher/ask')
  }

  const selected = queue.find((item) => item.localId === selectedId) ?? queue[0]
  const doneCount = queue.filter((item) => item.status === 'done').length
  const pendingCount = queue.filter((item) => item.status === 'ready' || item.status === 'error').length

  return (
    <div className="watcher-zone">
      <PageHeader
        eyebrow={t('brand.kicker')}
        title={t('quick.title')}
        description={t('quick.subtitle')}
        actions={
          <span className="chip chip-cyan">
            <ScanText size={11} />
            {t('quick.stepUpload')} → {t('quick.stepResult')}
          </span>
        }
      />

      {session && (
        <div className="mb-5">
          <ReadingContextBar session={session} />
        </div>
      )}

      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        multiple
        className="hidden"
        onChange={(event) => {
          if (event.target.files) void addFiles(event.target.files)
          event.target.value = ''
        }}
      />
      <input
        ref={cameraInputRef}
        type="file"
        accept="image/*"
        capture="environment"
        className="hidden"
        onChange={(event) => {
          if (event.target.files) void addFiles(event.target.files)
          event.target.value = ''
        }}
      />

      {queue.length === 0 ? (
        <div
          onDragOver={(event) => {
            event.preventDefault()
            setDragging(true)
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={(event) => {
            event.preventDefault()
            setDragging(false)
            if (event.dataTransfer.files.length) void addFiles(event.dataTransfer.files)
          }}
          className={`panel relative overflow-hidden rounded-[28px] border-dashed px-5 py-10 text-center transition-colors sm:py-16 ${
            dragging ? '!border-cyan-200/50 !bg-cyan-300/[0.05]' : ''
          }`}
        >
          <div className="pointer-events-none absolute inset-0 hidden sm:block">
            <div className="absolute left-1/2 top-1/2 h-[420px] w-[420px] -translate-x-1/2 -translate-y-1/2 rounded-full border border-violet-300/10" />
            <div className="absolute left-1/2 top-1/2 h-[280px] w-[280px] -translate-x-1/2 -translate-y-1/2 rounded-full border border-cyan-200/10" />
          </div>
          <div className="relative mx-auto max-w-lg">
            <span className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl border border-cyan-200/20 bg-cyan-300/[0.07] text-cyan-100 shadow-[0_0_50px_rgba(110,231,249,0.12)]">
              <ImagePlus size={26} strokeWidth={1.5} />
            </span>
            <h2 className="mt-5 font-display text-2xl text-star">{t('quick.dropTitle')}</h2>
            <p className="mx-auto mt-2 max-w-md text-[12.5px] leading-relaxed text-mist/70">
              {t('quick.dropHint')}
            </p>
            <div className="mt-6 flex flex-wrap items-center justify-center gap-2">
              <button type="button" className="btn btn-primary" onClick={() => fileInputRef.current?.click()}>
                <Upload size={15} />
                {t('quick.choosePhoto')}
              </button>
              <button type="button" className="btn btn-secondary" onClick={() => cameraInputRef.current?.click()}>
                <Camera size={15} />
                {t('quick.takePhoto')}
              </button>
            </div>
            <p className="mt-4 text-[10px] uppercase tracking-[0.16em] text-dim/70">
              {t('quick.signInHint')}
            </p>
          </div>
        </div>
      ) : (
        <div className="grid gap-5 lg:grid-cols-[310px_1fr]">
          <aside
            className={`panel h-fit rounded-[24px] p-4 ${
              selected?.status === 'done' ? 'order-2 lg:order-1' : 'order-1'
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <div>
                <p className="eyebrow">{t('quick.queue')}</p>
                <p className="mt-1 text-[10.5px] text-mist/50">{t('quick.queueHint')}</p>
              </div>
              <span className="chip !py-0.5 !text-[8.5px]">
                {doneCount}/{queue.length}
              </span>
            </div>

            <div className="mt-3 space-y-1.5">
              {queue.map((item, index) => {
                const active = selected?.localId === item.localId
                return (
                  <div
                    key={item.localId}
                    className={`group flex items-center gap-2 rounded-xl border p-1.5 transition-colors ${
                      active
                        ? 'border-cyan-200/30 bg-cyan-200/[0.055]'
                        : 'border-line/60 bg-white/[0.018] hover:border-line'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => setSelectedId(item.localId)}
                      className="flex min-w-0 flex-1 items-center gap-2 text-left"
                    >
                      <span className="relative h-12 w-10 shrink-0 overflow-hidden rounded-md border border-line/70 bg-void">
                        <img src={item.previewUrl} alt="" className="h-full w-full object-cover" />
                        {item.status === 'translating' && (
                          <span className="absolute inset-0 flex items-center justify-center bg-void/70">
                            <Loader2 size={14} className="animate-spin text-cyan-200" />
                          </span>
                        )}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="flex items-center gap-1.5">
                          <span className="truncate text-[11.5px] font-medium text-star">
                            {t('quick.pageNote', { page: index + 1 })}
                          </span>
                          <span className={statusChipClass(item.status)}>
                            {item.status === 'done'
                              ? t('quick.done')
                              : item.status === 'error'
                                ? t('quick.failed')
                                : item.status === 'translating'
                                  ? t('quick.processing')
                                  : t('quick.ready')}
                          </span>
                        </span>
                        <span className="mt-0.5 block truncate text-[9.5px] text-mist/45">
                          {item.status === 'done' && item.cached
                            ? t('quick.cached')
                            : item.status === 'done'
                              ? t('quick.lines', { count: item.result?.bubbles.length ?? 0 })
                              : t('quick.translatePage')}
                        </span>
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => removeItem(item.localId)}
                      className="icon-btn h-7 w-7 shrink-0 opacity-0 transition-opacity group-hover:opacity-100"
                      aria-label={t('quick.removePage', { index: index + 1 })}
                    >
                      <X size={12} />
                    </button>
                  </div>
                )
              })}
            </div>

            <div className="mt-4 space-y-2">
              <button
                type="button"
                className="btn btn-primary w-full"
                onClick={() => void translateAll()}
                disabled={processing || pendingCount === 0}
              >
                {processing ? <Loader2 size={14} className="animate-spin" /> : <Sparkles size={14} />}
                {processing
                  ? t('quick.translating')
                  : pendingCount === 1
                    ? t('quick.translatePage')
                    : pendingCount > 1
                      ? t('quick.translateAll', { count: pendingCount })
                      : t('quick.done')}
              </button>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={processing || queue.length >= MAX_PAGES}
                >
                  <Plus size={12} />
                  {t('quick.addMore')}
                </button>
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  onClick={() => setClearOpen(true)}
                  disabled={processing}
                >
                  <Trash2 size={12} />
                  {t('common.clear')}
                </button>
              </div>
            </div>

            <div className="mt-4 border-t border-line/60 pt-3">
              <label className="text-[10px] font-medium uppercase tracking-[0.14em] text-mist/55">
                <Languages size={10} className="mr-1 inline" />
                {t('quick.targetLanguage')}
              </label>
              <select
                value={targetLanguage}
                onChange={(event) => setTargetLanguage(event.target.value as TranslationLanguage)}
                className="field field-select mt-1.5 !py-2 !text-[12px]"
                disabled={processing}
                aria-label={t('quick.targetLanguage')}
              >
                {TRANSLATION_LANGUAGES.map((code) => (
                  <option key={code} value={code}>
                    {LANGUAGE_NAMES[code]}
                  </option>
                ))}
              </select>

              <label className="mt-2.5 block text-[10px] font-medium uppercase tracking-[0.14em] text-mist/55">
                {t('quick.sourceLanguage')}
              </label>
              <select
                value={sourceLanguage}
                onChange={(event) =>
                  setSourceLanguage(event.target.value as 'auto' | TranslationLanguage)
                }
                className="field field-select mt-1.5 !py-2 !text-[12px]"
                disabled={processing}
                aria-label={t('quick.sourceLanguage')}
              >
                <option value="auto">{t('quick.autoDetect')}</option>
                {TRANSLATION_LANGUAGES.map((code) => (
                  <option key={code} value={code}>
                    {LANGUAGE_NAMES[code]}
                  </option>
                ))}
              </select>

              <div className="mt-3">
                <label className="text-[10px] font-medium uppercase tracking-[0.14em] text-mist/55">
                  {t('quick.session')}
                </label>
                <select
                  value={session?.id ?? ''}
                  onChange={(event) => setActive(event.target.value)}
                  className="field field-select mt-1.5 !py-2 !text-[12px]"
                  aria-label={t('quick.session')}
                >
                  {sessions.length === 0 && <option value="">{t('reading.noSessions')}</option>}
                  {sessions.map((candidate) => (
                    <option key={candidate.id} value={candidate.id}>
                      {candidate.title}
                    </option>
                  ))}
                </select>
                <p className="mt-1.5 text-[10px] leading-relaxed text-mist/45">{t('quick.sessionHint')}</p>
              </div>
            </div>
          </aside>

          <section
            className={`panel min-h-[440px] rounded-[24px] p-5 sm:p-6 ${
              selected?.status === 'done' ? 'order-1 lg:order-2' : 'order-2'
            }`}
          >
            {selected ? (
              <div>
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="eyebrow">
                      {t('quick.pageOf', { current: queue.indexOf(selected) + 1, total: queue.length })}
                    </p>
                    <p className="mt-1 text-[11px] text-mist/50">
                      {selected.status === 'done' && selected.result
                        ? t('quick.lines', { count: selected.result.bubbles.length })
                        : t('quick.stepResult')}
                    </p>
                  </div>
                  {selected.status === 'done' && selected.result && (
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        onClick={() => askAboutPage(selected)}
                      >
                        <ScanText size={12} />
                        {t('quick.askAboutPage')}
                      </button>
                    </div>
                  )}
                </div>

                {selected.status === 'ready' && (
                  <div className="mt-4 overflow-hidden rounded-2xl border border-line/70 bg-void/40">
                    <div className="flex max-h-[52vh] justify-center overflow-hidden">
                      <img
                        src={selected.previewUrl}
                        alt={t('common.image')}
                        className="h-auto max-h-[52vh] w-auto max-w-full object-contain"
                      />
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line/60 px-4 py-3">
                      <p className="text-[11.5px] text-mist/60">{t('quick.dropHint')}</p>
                      <button type="button" className="btn btn-primary btn-sm" onClick={() => void translateAll()}>
                        <ScanText size={12} />
                        {t('quick.translatePage')}
                      </button>
                    </div>
                  </div>
                )}

                {selected.status === 'translating' && (
                  <div className="flex min-h-[320px] flex-col items-center justify-center gap-4 text-center">
                    <div className="relative">
                      <span className="absolute inset-0 animate-ping rounded-full bg-cyan-300/15" />
                      <span className="relative flex h-14 w-14 items-center justify-center rounded-full border border-cyan-200/25 bg-cyan-300/[0.07]">
                        <Loader2 size={22} className="animate-spin text-cyan-200" />
                      </span>
                    </div>
                    <div>
                      <p className="font-display text-lg text-star">{t('quick.translating')}</p>
                      <p className="mt-1 text-[11.5px] text-mist/55">{t('quick.queueHint')}</p>
                    </div>
                  </div>
                )}

                {selected.status === 'error' && (
                  <div className="mt-4 rounded-2xl border border-rose-300/20 bg-rose-400/[0.05] p-5">
                    <div className="flex items-start gap-3">
                      <AlertCircle size={18} className="mt-0.5 shrink-0 text-rose-300" />
                      <div className="min-w-0 flex-1">
                        <p className="font-display text-[15px] text-rose-50">{t('quick.errorTitle')}</p>
                        <p className="mt-1 text-[12px] leading-relaxed text-rose-100/70">
                          {t(selected.errorKey ?? 'errors.generic')}
                        </p>
                        <div className="mt-3 flex flex-wrap gap-2">
                          <button
                            type="button"
                            className="btn btn-secondary btn-sm"
                            onClick={() => void translateAll()}
                            disabled={processing}
                          >
                            <RefreshCcw size={12} />
                            {t('common.retry')}
                          </button>
                          {selected.errorCode === 'no_backend' && (
                            <Link to="/settings" className="btn btn-primary btn-sm">
                              {t('settings.configureWorker')}
                              <ArrowRight size={12} />
                            </Link>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                {selected.status === 'done' && selected.result && (
                  <div className="mt-4">
                    <TranslationView
                      result={selected.result}
                      cached={selected.cached}
                      glossary={session?.glossary ?? []}
                      characters={session?.charactersMet ?? []}
                      onRemoveTerm={(source) => session && removeGlossaryEntry(session.id, source)}
                      onRemoveCharacter={(name) => session && removeCharacter(session.id, name)}
                    />

                    <div className="mt-5 flex flex-wrap items-center gap-2 border-t border-line/60 pt-4">
                      <button type="button" className="btn btn-primary btn-lg" onClick={translateAnother}>
                        <ImagePlus size={15} />
                        {t('quick.translateAnother')}
                      </button>
                      <button type="button" className="btn btn-secondary" onClick={() => askAboutPage(selected)}>
                        <ScanText size={14} />
                        {t('quick.askAboutPage')}
                        <ChevronRight size={12} />
                      </button>
                    </div>
                    <p className="mt-2 text-[10.5px] text-mist/45">{t('quick.askHint')}</p>
                  </div>
                )}
              </div>
            ) : (
              <div className="flex min-h-[320px] flex-col items-center justify-center text-center">
                <Check size={22} className="text-cyan-200/70" />
                <p className="mt-2 font-display text-lg text-star">{t('quick.stepResult')}</p>
              </div>
            )}
          </section>
        </div>
      )}

      <Modal
        open={clearOpen}
        onClose={() => setClearOpen(false)}
        title={t('quick.clearQueue')}
        description={t('quick.clearQueueConfirm')}
        size="sm"
        footer={
          <>
            <button type="button" className="btn btn-ghost" onClick={() => setClearOpen(false)}>
              {t('common.cancel')}
            </button>
            <button type="button" className="btn btn-danger" onClick={clearQueue}>
              {t('common.clear')}
            </button>
          </>
        }
      >
        <p className="text-[12px] text-mist/60">{t('quick.sessionHint')}</p>
      </Modal>
    </div>
  )
}
