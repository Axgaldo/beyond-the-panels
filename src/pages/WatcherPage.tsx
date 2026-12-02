import { useEffect, useRef, useState } from 'react'
import {
  ArrowUp,
  BookOpenText,
  Camera,
  Check,
  ImagePlus,
  Loader2,
  MessagesSquare,
  Paperclip,
  Plus,
  RefreshCcw,
  ScanText,
  Sparkles,
  Trash2,
  History,
} from 'lucide-react'
import { Link } from 'react-router-dom'
import { evaluateAskGate } from '@shared/policy'
import {
  LANGUAGE_NAMES,
  TRANSLATION_LANGUAGES,
  type SpoilerGate,
  type TranslationLanguage,
  type TranslationResult,
  type UsageEstimate,
} from '@shared/types'
import { useI18n, type MessageKey } from '@/i18n'
import { Sigil } from '@/components/Sigil'
import { Modal } from '@/components/Modal'
import { SpoilerShieldChip } from '@/watcher/components/ReadingContextBar'
import { TranslationView } from '@/watcher/components/TranslationView'
import { AskMessageView } from '@/watcher/components/AskMessage'
import type { ChatMessage } from '@/watcher/chatTypes'
import {
  createConversationId,
  deleteConversation,
  ensureConversation,
  listConversations,
  loadConversation,
  saveConversation,
  updateConversation,
  type ConversationPageRecord,
  type ConversationSummary,
} from '@/watcher/conversations'
import { askWatcher, translatePage, warmUpWatcher, WatcherApiError } from '@/watcher/api'
import { watcherErrorCode, watcherErrorKey } from '@/watcher/errors'
import { getCachedTranslation, putCachedTranslation } from '@/watcher/translationCache'
import { blobToDataUrl, getPageImage, prepareImage, savePageImage } from '@/watcher/image'
import { useActiveSession, useSessionStore, sessionGlossaryHash } from '@/store/sessions'
import { usePrefsStore } from '@/store/prefs'
import { useUsageStore } from '@/store/usage'
import { notify } from '@/store/toast'

type Mode = 'translate' | 'ask'
type PageStatus = 'ready' | 'translating' | 'done' | 'error'

function formatConversationDate(timestamp: number): string {
  const date = new Date(timestamp)
  const now = new Date()
  if (date.toDateString() === now.toDateString()) {
    return date.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' })
  }
  return date.toLocaleDateString(undefined, { day: 'numeric', month: 'short' })
}

interface PageItem {
  key: string
  imageId: string
  dataUrl: string
  previewUrl: string
  status: PageStatus
  result?: TranslationResult
  usage?: UsageEstimate
  cached?: boolean
  errorKey?: MessageKey
  errorCode?: string
}

const MAX_PAGES = 8

function newMessageId(): string {
  return `msg-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`
}

function summarizeTranslation(result: TranslationResult): string {
  const lines = [`Source: ${result.sourceLanguage}. Target: ${result.targetLanguage.toUpperCase()}.`]
  for (const bubble of result.bubbles.slice(0, 30)) {
    lines.push(`${bubble.order}. ${bubble.original} => ${bubble.translation}`)
  }
  if (result.terminology.length) {
    lines.push(
      `Terminology: ${result.terminology.map((entry) => `${entry.source} => ${entry.target}`).join('; ')}`,
    )
  }
  return lines.join('\n').slice(0, 3500)
}

/**
 * Text questions can be answered from an existing translation without sending
 * the image again. Only questions about faces, costumes, objects, symbols or
 * composition need a fresh visual analysis.
 */
function questionNeedsVision(question: string): boolean {
  return /\b(?:who|character|face|expression|costume|wear|wearing|look|looks|object|symbol|colour|color|panel|art|draw|background|pose|action|image|picture|scene|show|shows|visible|what\s+is\s+this|what'?s\s+this)\b|qui[eÃ©]n|personaje|cara|expresi[oÃ³]n|lleva|traje|aspecto|objeto|s[iÃ­]mbolo|color|vi[nÃ±]eta|dibujo|fondo|pose|acci[oÃ³]n|imagen|escena|muestra|visible|qu[eÃ©]\s+es\s+esto/i.test(
    question,
  )
}

function digestFromAnswer(answer: ChatMessage['answer'], extra?: string): string | undefined {
  if (!answer) return extra
  const parts = [
    ...answer.observations.map((observation) => `Observed: ${observation}`),
    ...answer.identifications.map(
      (identification) => `Identified (${identification.confidence}): ${identification.claim}`,
    ),
    answer.answer ? `Previous answer: ${answer.answer}` : '',
    extra ?? '',
  ].filter(Boolean)
  const digest = parts.join('\n').slice(0, 2400)
  return digest.length > 20 ? digest : undefined
}

export default function WatcherPage({ initialMode = 'translate' }: { initialMode?: Mode }) {
  const { t } = useI18n()
  const session = useActiveSession()
  const activeSessionId = useSessionStore((state) => state.activeSessionId)
  const ensureSession = useSessionStore((state) => state.ensureSession)
  const mergeTranslation = useSessionStore((state) => state.mergeTranslation)
  const removeGlossaryEntry = useSessionStore((state) => state.removeGlossaryEntry)
  const removeCharacter = useSessionStore((state) => state.removeCharacter)
  const defaultReveal = usePrefsStore((state) => state.defaultRevealLevel)
  const defaultTarget = usePrefsStore((state) => state.defaultTargetLanguage)
  const recordUsage = useUsageStore((state) => state.record)

  const galleryRef = useRef<HTMLInputElement | null>(null)
  const cameraRef = useRef<HTMLInputElement | null>(null)
  const composerRef = useRef<HTMLTextAreaElement | null>(null)
  const pageEndRef = useRef<HTMLDivElement | null>(null)
  const pagesRef = useRef<PageItem[]>([])
  const digestsRef = useRef<Record<string, string>>({})
  const lastSentImageRef = useRef<Set<string>>(new Set())

  const [mode, setMode] = useState<Mode>(initialMode)
  const [pages, setPages] = useState<PageItem[]>([])
  const [activeKey, setActiveKey] = useState<string | null>(null)
  const [targetLanguage, setTargetLanguage] = useState<TranslationLanguage>(defaultTarget)
  const [messages, setMessages] = useState<ChatMessage[]>([])
  const [conversationId, setConversationId] = useState<string>('')
  const [conversations, setConversations] = useState<ConversationSummary[]>([])
  const [historyOpen, setHistoryOpen] = useState(false)
  const [input, setInput] = useState('')
  const [thinking, setThinking] = useState(false)
  const sendingRef = useRef(false)
  const [processingAll, setProcessingAll] = useState(false)
  const [dragging, setDragging] = useState(false)
  const [viewerOpen, setViewerOpen] = useState(false)

  pagesRef.current = pages

  const resetPages = () => {
    for (const page of pagesRef.current) URL.revokeObjectURL(page.previewUrl)
    pagesRef.current = []
    setPages([])
    setActiveKey(null)
    digestsRef.current = {}
    lastSentImageRef.current.clear()
    setViewerOpen(false)
  }

  const currentConversationId = (): string => {
    if (conversationId) return conversationId
    const id = createConversationId()
    setConversationId(id)
    return id
  }

  const persistPages = (list: PageItem[]) => {
    const records: ConversationPageRecord[] = list.map((page) => ({
      imageId: page.imageId,
      createdAt: Date.now(),
    }))
    void updateConversation(currentConversationId(), { pages: records })
  }

  /**
   * Pages live in IndexedDB as blobs; the conversation only stores their ids.
   * Restoring rebuilds the data URL (for re-sending) and the preview URL, and
   * reuses the cached translation so a reload costs no tokens.
   */
  const restorePages = async (records: ConversationPageRecord[]): Promise<PageItem[]> => {
    const items: PageItem[] = []
    for (const record of records) {
      const stored = await getPageImage(record.imageId)
      if (!stored) continue
      const [dataUrl, cached] = await Promise.all([
        blobToDataUrl(stored.blob),
        getCachedTranslation(record.imageId, targetLanguage),
      ])
      items.push({
        key: `page-${record.imageId}`,
        imageId: record.imageId,
        dataUrl,
        previewUrl: URL.createObjectURL(stored.blob),
        status: cached ? 'done' : 'ready',
        result: cached?.result,
        usage: cached?.usage,
        cached: Boolean(cached),
      })
    }
    return items
  }

  const applyConversation = async (data: {
    id: string
    messages: ChatMessage[]
    pages: ConversationPageRecord[]
    digests: Record<string, string>
  }) => {
    resetPages()
    setMessages(data.messages)
    setConversationId(data.id)
    digestsRef.current = { ...data.digests }
    const restored = await restorePages(data.pages)
    pagesRef.current = restored
    setPages(restored)
    setActiveKey(restored[0]?.key ?? null)
  }

  useEffect(() => {
    setMode(initialMode)
  }, [initialMode])

  useEffect(() => {
    // Pay the model cold start while the reader is choosing a page.
    warmUpWatcher()
  }, [])

  useEffect(() => {
    if (!activeSessionId) ensureSession(defaultReveal, t('reading.unnamed'))
  }, [activeSessionId, ensureSession, defaultReveal, t])

  useEffect(() => {
    let cancelled = false
    void ensureConversation().then(async (found) => {
      if (cancelled) return
      if (found) {
        await applyConversation(found)
      } else {
        setConversationId(createConversationId())
      }
      const list = await listConversations()
      if (!cancelled) setConversations(list)
    })
    return () => {
      cancelled = true
    }
  }, [])

  useEffect(() => {
    return () => {
      for (const page of pagesRef.current) URL.revokeObjectURL(page.previewUrl)
    }
  }, [])

  useEffect(() => {
    pageEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' })
  }, [messages.length, thinking])

  const activePage = pages.find((page) => page.key === activeKey) ?? pages[0]
  // Without an attached page there is nothing to filter: show the whole thread.
  const visibleMessages = activePage
    ? messages.filter((message) => !message.imageId || message.imageId === activePage.imageId)
    : messages

  const addFiles = async (files: FileList | File[]) => {
    const list = Array.from(files).filter((file) => file.type.startsWith('image/'))
    if (!list.length) return
    const remaining = MAX_PAGES - pages.length
    if (remaining <= 0) {
      notify(t('errors.imageTooMany'), 'error')
      return
    }
    if (list.length > remaining) notify(t('errors.imageTooMany'), 'error')

    let firstKey: string | null = null
    const created: PageItem[] = []
    for (const file of list.slice(0, remaining)) {
      try {
        const prepareStarted = performance.now()
        const prepared = await prepareImage(file)
        console.info('[watcher] image prepared', {
          ms: Math.round(performance.now() - prepareStarted),
          bytes: prepared.bytes,
          width: prepared.width,
          height: prepared.height,
        })
        await savePageImage(prepared)
        const item: PageItem = {
          key: `${prepared.id}-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
          imageId: prepared.id,
          dataUrl: prepared.dataUrl,
          previewUrl: URL.createObjectURL(prepared.blob),
          status: 'ready',
        }
        firstKey ??= item.key
        created.push(item)
        setPages((current) => [...current, item])
      } catch {
        notify(t('errors.imageRead'), 'error')
      }
    }
    if (created.length) {
      persistPages([...pagesRef.current, ...created])
    }
    if (firstKey) {
      setActiveKey((current) => current ?? firstKey)
      setMode('translate')
    }
  }

  const updatePage = (key: string, patch: Partial<PageItem>) => {
    setPages((current) => current.map((page) => (page.key === key ? { ...page, ...patch } : page)))
  }

  const removePage = (key: string) => {
    const page = pages.find((item) => item.key === key)
    if (page) URL.revokeObjectURL(page.previewUrl)
    const remaining = pages.filter((item) => item.key !== key)
    setPages(remaining)
    if (page) {
      const nextDigests = { ...digestsRef.current }
      delete nextDigests[page.imageId]
      digestsRef.current = nextDigests
      void updateConversation(currentConversationId(), {
        pages: remaining.map((item) => ({ imageId: item.imageId, createdAt: Date.now() })),
        digests: nextDigests,
      })
    }
    if (activeKey === key) {
      const next = pages.find((item) => item.key !== key)
      setActiveKey(next?.key ?? null)
    }
  }

  const rescanPage = (page: PageItem) => {
    lastSentImageRef.current.delete(page.imageId)
    const nextDigests = { ...digestsRef.current }
    delete nextDigests[page.imageId]
    digestsRef.current = nextDigests
    void updateConversation(currentConversationId(), { digests: nextDigests })
    notify(t('watcher.rescanHint'))
  }

  const translateOne = async (key: string) => {
    const page = pagesRef.current.find((item) => item.key === key)
    if (!page || page.status === 'translating') return
    updatePage(key, { status: 'translating', errorCode: undefined, errorKey: undefined })
    setActiveKey(key)

    const current =
      useSessionStore.getState().sessions.find((candidate) => candidate.id === activeSessionId) ??
      ensureSession(defaultReveal, t('reading.unnamed'))

    try {
      const cached = await getCachedTranslation(page.imageId, targetLanguage)
      if (cached) {
        updatePage(key, {
          status: 'done',
          result: cached.result,
          usage: cached.usage,
          cached: true,
        })
        mergeTranslation(current.id, cached.result)
        return
      }

      const response = await translatePage({
        image: page.dataUrl,
        targetLanguage,
        pageHint: current.pageCount + 1,
        session: { ...current, confirmed: {}, facts: [] },
      })
      await putCachedTranslation({
        imageId: page?.imageId,
        language: targetLanguage,
        glossaryKey: sessionGlossaryHash(current),
        result: response.result,
        usage: response.usage,
      })
      updatePage(key, {
        status: 'done',
        result: response.result,
        usage: response.usage,
        cached: false,
      })
      mergeTranslation(current.id, response.result)
      recordUsage(response.usage)
      console.info('[watcher] translate timing', {
        ...response.meta.timings,
        imageBytes: response.meta.imageBytes,
        promptTokens: response.usage.promptTokens,
        completionTokens: response.usage.completionTokens,
      })
    } catch (error) {
      console.warn('[watcher] translate failed', error)
      updatePage(key, {
        status: 'error',
        errorKey: watcherErrorKey(error),
        errorCode: watcherErrorCode(error),
      })
    }
  }

  const translateAll = async () => {
    if (processingAll) return
    const pending = pagesRef.current.filter(
      (page) => page.status === 'ready' || page.status === 'error',
    )
    if (!pending.length) return
    setProcessingAll(true)
    for (const page of pending) await translateOne(page.key)
    setProcessingAll(false)
  }

  const translationText = activePage?.result ? summarizeTranslation(activePage.result) : undefined

  const appendMessage = (message: ChatMessage) => {
    setMessages((current) => {
      const next = [...current, message]
      const id = conversationId || createConversationId()
      if (!conversationId) setConversationId(id)
      void saveConversation(id, next).then(async () => {
        setConversations(await listConversations())
      })
      return next
    })
  }

  const send = async (override?: string) => {
    if (thinking || sendingRef.current) return
    const question = (override ?? input).trim()
    if (!question) return
    sendingRef.current = true

    const current =
      session ?? ensureSession(defaultReveal, t('reading.unnamed'))
    const page = activePage
    const pageMessages = visibleMessages
    const needsVision = Boolean(page) && (!page.result || questionNeedsVision(question))
    const includeImage = Boolean(page) && needsVision && !lastSentImageRef.current.has(page.imageId)
    const digest = page ? digestsRef.current[page.imageId] : undefined
    const requestTranslation =
      includeImage && translationText
        ? translationText
        : !digest && translationText
          ? translationText
          : undefined

    const localGate: SpoilerGate = evaluateAskGate({
      question,
      hasImage: includeImage,
      hasTranslation: Boolean(requestTranslation),
      hasEstablishedPage: Boolean(digest && digest.length > 20),
      session: current,
    })

    const userMessage: ChatMessage = {
      id: newMessageId(),
      role: 'user',
      text: question,
      createdAt: Date.now(),
      imageId: page?.imageId,
      translation: includeImage ? page?.result : undefined,
    }
    setInput('')
    appendMessage(userMessage)
    setThinking(true)

    if (localGate.decision !== 'answer') {
      appendMessage(
        {
          id: newMessageId(),
          role: 'watcher',
          text: '',
          createdAt: Date.now(),
          imageId: page?.imageId,
          gate: localGate,
        },
      )
      setThinking(false)
      sendingRef.current = false
      return
    }

    try {
      const recentTurns = pageMessages.slice(-4).map((message) => ({
        role: message.role,
        text: message.role === 'user' ? message.text : message.answer?.answer ?? '',
      }))

      const response = await askWatcher({
        question,
        image: includeImage && page ? page.dataUrl : undefined,
        translationSummary: requestTranslation,
        pageDigest: includeImage ? undefined : digest,
        session: current,
        recentTurns,
      })

      if (response.usage.neurons > 0) recordUsage(response.usage)
      if (includeImage && response.gate.decision === 'answer') {
        if (page) lastSentImageRef.current.add(page.imageId)
      }

      appendMessage(
        {
          id: newMessageId(),
          role: 'watcher',
          text: response.answer.answer,
          createdAt: Date.now(),
          imageId: page?.imageId,
          answer: response.answer,
          gate: response.gate,
          neurons: response.usage.neurons,
        },
      )

      if (response.gate.decision === 'answer' && response.answer.answer) {
        const nextDigest = digestFromAnswer(response.answer, translationText)
        if (nextDigest && page) {
          const nextDigests = { ...digestsRef.current, [page.imageId]: nextDigest }
          digestsRef.current = nextDigests
          void updateConversation(currentConversationId(), { digests: nextDigests })
        }
      }
      console.info('[watcher] ask timing', {
        ...response.meta.timings,
        promptTokens: response.usage.promptTokens,
        completionTokens: response.usage.completionTokens,
        usedImage: response.meta.usedImage,
      })
    } catch (error) {
      appendMessage(
        {
          id: newMessageId(),
          role: 'watcher',
          text: t(watcherErrorKey(error)),
          createdAt: Date.now(),
          imageId: page?.imageId,
          error: true,
          errorCode: error instanceof WatcherApiError ? error.code : undefined,
        },
      )
    } finally {
      setThinking(false)
      sendingRef.current = false
    }
  }

  const focusComposer = () => {
    window.setTimeout(() => composerRef.current?.focus(), 30)
  }

  const suggestion = (text: string) => {
    setInput(text)
    focusComposer()
  }

  const startConversation = () => {
    resetPages()
    setMessages([])
    setConversationId(createConversationId())
    setHistoryOpen(false)
  }

  const openConversation = async (id: string) => {
    setHistoryOpen(false)
    if (id === conversationId) return
    const data = await loadConversation(id)
    if (!data) return
    await applyConversation(data)
  }

  const removeConversation = async (id: string) => {
    await deleteConversation(id)
    const rest = await listConversations()
    setConversations(rest)
    if (id !== conversationId) return
    if (rest[0]) {
      const data = await loadConversation(rest[0].id)
      if (data) {
        await applyConversation(data)
        return
      }
    }
    startConversation()
  }

  return (
    <div className="mx-auto max-w-5xl">
      <div className="mb-3 flex flex-wrap items-start justify-between gap-2 px-1">
        <div>
          <h1 className="font-display text-[clamp(2rem,5vw,3rem)] text-star">
            {t('home.watcherTitle')}
          </h1>
          <p className="mt-1 text-[12px] text-mist/60">{t('watcher.subtitle')}</p>
        </div>
        <div className="flex items-center gap-2">
          <SpoilerShieldChip />
          <div className="relative">
            <button
              type="button"
              className="chip chip-cyan"
              onClick={() => setHistoryOpen((open) => !open)}
              aria-expanded={historyOpen}
              aria-label={t('watcher.history')}
            >
              <History size={11} />
              <span className="hidden sm:inline">{t('watcher.history')}</span>
              {conversations.length > 0 && (
                <span className="tabular-nums opacity-70">{conversations.length}</span>
              )}
            </button>

            {historyOpen && (
              <>
                <button
                  type="button"
                  className="fixed inset-0 z-20 cursor-default"
                  aria-label={t('common.close')}
                  onClick={() => setHistoryOpen(false)}
                />
                <div className="absolute right-0 z-30 mt-1.5 w-[min(19rem,calc(100vw-2rem))] rounded-2xl border border-line bg-ink/95 p-1.5 shadow-2xl backdrop-blur">
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm w-full justify-start"
                    onClick={startConversation}
                  >
                    <Plus size={12} />
                    {t('watcher.newChat')}
                  </button>
                  <ul className="mt-1 max-h-[min(60vh,22rem)] space-y-0.5 overflow-y-auto">
                    {conversations.length === 0 && (
                      <li className="px-2 py-3 text-[11px] text-mist/45">{t('watcher.noChats')}</li>
                    )}
                    {conversations.map((conversation) => (
                      <li
                        key={conversation.id}
                        className={`flex items-center gap-0.5 rounded-lg ${
                          conversation.id === conversationId ? 'bg-white/[0.06]' : ''
                        }`}
                      >
                        <button
                          type="button"
                          className="min-w-0 flex-1 px-2 py-1.5 text-left"
                          onClick={() => void openConversation(conversation.id)}
                        >
                          <span className="block truncate text-[11.5px] text-star">
                            {conversation.title || t('watcher.untitled')}
                          </span>
                          <span className="block text-[9px] text-mist/40">
                            {formatConversationDate(conversation.updatedAt)}
                          </span>
                        </button>
                        <button
                          type="button"
                          className="mr-1 flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-mist/35 hover:bg-rose-300/10 hover:text-rose-200"
                          aria-label={t('watcher.deleteChat')}
                          onClick={() => void removeConversation(conversation.id)}
                        >
                          <Trash2 size={11} />
                        </button>
                      </li>
                    ))}
                  </ul>
                </div>
              </>
            )}
          </div>
        </div>
      </div>

      {session && (
        <div className="mb-3">
          <p className="text-[10px] text-mist/40">{t('watcher.contextHint')}</p>
        </div>
      )}

      <input
        ref={galleryRef}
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
        ref={cameraRef}
        type="file"
        accept="image/*"
        capture="environment"
        className="hidden"
        onChange={(event) => {
          if (event.target.files) void addFiles(event.target.files)
          event.target.value = ''
        }}
      />

      {!activePage ? (
        <>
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
          className={`panel mt-3 border-dashed px-5 py-10 text-center sm:py-14 ${
            dragging ? 'border-comic-yellow/60' : ''
          }`}
        >
          <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-white/[0.04] text-mist">
            <ImagePlus size={24} strokeWidth={1.6} />
          </span>
          <h2 className="mt-4 font-display text-2xl text-star">{t('watcher.uploadTitle')}</h2>
          <p className="mx-auto mt-1 max-w-sm text-[12px] leading-relaxed text-mist/55">
            {t('watcher.uploadHint')}
          </p>
          <div className="mt-5 flex flex-wrap justify-center gap-2">
            <button type="button" className="btn btn-primary" onClick={() => galleryRef.current?.click()}>
              <ImagePlus size={14} />
              {t('watcher.choose')}
            </button>
            <button type="button" className="btn btn-secondary" onClick={() => cameraRef.current?.click()}>
              <Camera size={14} />
              {t('watcher.take')}
            </button>
          </div>
          <p className="mt-4 text-[10px] text-mist/35">{t('watcher.localOnly')}</p>
        </div>
        <div className="panel mt-3 flex flex-col p-3">
          <div className="flex max-h-[46vh] flex-col gap-3 overflow-y-auto">
            {visibleMessages.map((message) => (
              <AskMessageView
                key={message.id}
                message={message}
                onSuggestion={suggestion}
                onAttach={() => galleryRef.current?.click()}
                onRephrase={focusComposer}
              />
            ))}
            {thinking && (
              <div className="flex items-center gap-2 text-[11px] text-mist/55">
                <Loader2 size={13} className="animate-spin text-magenta" />
                {t('ask.thinking')}
              </div>
            )}
            <div ref={pageEndRef} />
          </div>
          <div className="mt-3 border-t border-line/50 pt-2.5">
            <div className="flex items-end gap-1.5">
              <button
                type="button"
                className="icon-btn mb-0.5 h-8 w-8 shrink-0"
                onClick={() => galleryRef.current?.click()}
                aria-label={t('ask.attach')}
              >
                <Paperclip size={15} />
              </button>
              <textarea
                ref={composerRef}
                value={input}
                onChange={(event) => setInput(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === 'Enter' && !event.shiftKey) {
                    event.preventDefault()
                    void send()
                  }
                }}
                rows={1}
                maxLength={1200}
                placeholder={t('watcher.askPlaceholder')}
                className="field max-h-28 min-h-[38px] flex-1 resize-none !rounded-xl !py-2 text-[12px]"
                aria-label={t('watcher.askPlaceholder')}
              />
              <button
                type="button"
                className="mb-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-magenta text-ink disabled:opacity-35"
                onClick={() => void send()}
                disabled={thinking || !input.trim()}
                aria-label={t('ask.send')}
              >
                {thinking ? <Loader2 size={15} className="animate-spin" /> : <ArrowUp size={16} />}
              </button>
            </div>
            <p className="mt-2 text-[9.5px] leading-relaxed text-mist/40">{t('watcher.generalHint')}</p>
          </div>
        </div>
        </>
      ) : (
        <div className="mt-3 grid gap-3 lg:grid-cols-[360px_minmax(0,1fr)]">
          <aside className="panel self-start p-2.5">
            <div className="flex max-h-[160px] items-center justify-center overflow-hidden rounded-xl bg-black/30 sm:max-h-[320px] lg:max-h-[520px]">
              <button
                type="button"
                className="group h-full w-full cursor-zoom-in"
                onClick={() => setViewerOpen(true)}
                aria-label={t('watcher.viewPage')}
              >
                <img
                  src={activePage.previewUrl}
                  alt={t('watcher.page', { n: pages.indexOf(activePage) + 1 })}
                  className="h-auto max-h-[160px] w-auto max-w-full object-contain transition-opacity group-hover:opacity-90 sm:max-h-[320px] lg:max-h-[520px]"
                />
              </button>
            </div>

            <div className="mt-2 flex flex-wrap items-center gap-1.5">
              <button type="button" className="btn btn-secondary btn-sm" onClick={() => galleryRef.current?.click()}>
                <Plus size={11} />
                {t('watcher.addPage')}
              </button>
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={() => rescanPage(activePage)}
              >
                <RefreshCcw size={11} />
                {t('watcher.rescan')}
              </button>
              {pages.length > 1 && (
                <button
                  type="button"
                  className="btn btn-ghost btn-sm text-rose-200/70"
                  onClick={() => removePage(activePage.key)}
                >
                  <Trash2 size={11} />
                  {t('watcher.removePage')}
                </button>
              )}
              <span className="ml-auto text-[9px] text-mist/40">
                {t('watcher.page', { n: pages.indexOf(activePage) + 1 })}
              </span>
            </div>

            {pages.length > 1 && (
              <div className="no-scrollbar mt-2 flex gap-1.5 overflow-x-auto border-t border-line/50 pt-2">
                {pages.map((page, index) => (
                  <button
                    key={page.key}
                    type="button"
                    onClick={() => setActiveKey(page.key)}
                    className={`relative h-12 w-9 shrink-0 overflow-hidden rounded-md border ${
                      page.key === activePage.key
                        ? 'border-comic-yellow'
                        : 'border-line/50 opacity-60 hover:opacity-100'
                    }`}
                    aria-label={t('watcher.page', { n: index + 1 })}
                  >
                    <img src={page.previewUrl} alt="" className="h-full w-full object-cover" />
                    {page.status === 'done' && (
                      <span className="absolute inset-x-0 bottom-0 flex justify-center bg-black/70 py-0.5">
                        <Check size={9} className="text-comic-yellow" />
                      </span>
                    )}
                  </button>
                ))}
              </div>
            )}
          </aside>

          <section className="panel flex min-h-[360px] min-w-0 flex-col overflow-hidden p-3 sm:p-4 lg:min-h-[420px]">
            <div className="flex gap-1 rounded-xl bg-white/[0.03] p-1">
              <button
                type="button"
                onClick={() => setMode('translate')}
                className={`flex flex-1 items-center justify-center gap-1.5 rounded-lg px-2 py-2 text-[10px] font-semibold ${
                  mode === 'translate' ? 'bg-comic-yellow text-ink' : 'text-mist/70 hover:text-star'
                }`}
              >
                <ScanText size={13} />
                {t('watcher.modeTranslate')}
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode('ask')
                  focusComposer()
                }}
                className={`flex flex-1 items-center justify-center gap-1.5 rounded-lg px-2 py-2 text-[10px] font-semibold ${
                  mode === 'ask' ? 'bg-magenta text-ink' : 'text-mist/70 hover:text-star'
                }`}
              >
                <MessagesSquare size={13} />
                {t('watcher.modeAsk')}
                {visibleMessages.length > 0 && (
                  <span className="rounded-full bg-black/15 px-1.5 text-[8px]">{visibleMessages.length}</span>
                )}
              </button>
            </div>

            {mode === 'translate' ? (
              <div className="flex min-h-0 flex-1 flex-col pt-3">
                <div className="flex flex-wrap items-center gap-2">
                  <select
                    value={targetLanguage}
                    onChange={(event) => setTargetLanguage(event.target.value as TranslationLanguage)}
                    className="field field-select !w-auto flex-1 !py-2 !text-[11px] sm:max-w-[190px]"
                    aria-label={t('quick.targetLanguage')}
                  >
                    {TRANSLATION_LANGUAGES.map((code) => (
                      <option key={code} value={code}>
                        {LANGUAGE_NAMES[code]}
                      </option>
                    ))}                  </select>
                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    onClick={() => void translateOne(activePage.key)}
                    disabled={activePage.status === 'translating'}
                  >
                    {activePage.status === 'translating' ? (
                      <Loader2 size={12} className="animate-spin" />
                    ) : (
                      <ScanText size={12} />
                    )}
                    {activePage.status === 'translating'
                      ? t('watcher.translating')
                      : activePage.result
                        ? t('watcher.translateAction')
                        : t('watcher.translateAction')}
                  </button>
                  {pages.length > 1 && (
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm"
                      onClick={() => void translateAll()}
                      disabled={processingAll}
                    >
                      {processingAll ? <Loader2 size={11} className="animate-spin" /> : null}
                      {t('watcher.translateAll')}
                    </button>
                  )}
                </div>

                {activePage.status === 'error' && (
                  <div className="mt-3 rounded-xl border border-rose-300/20 bg-rose-300/[0.04] p-3">
                    <p className="text-[11.5px] text-rose-100/80">
                      {t(activePage.errorKey ?? 'errors.generic')}
                    </p>
                    <div className="mt-2 flex gap-2">
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        onClick={() => void translateOne(activePage.key)}
                      >
                        {t('common.retry')}
                      </button>
                      {activePage.errorCode === 'no_backend' && (
                        <Link to="/settings" className="btn btn-primary btn-sm">
                          {t('settings.configureWorker')}
                        </Link>
                      )}
                    </div>
                  </div>
                )}

                {activePage.status === 'translating' && !activePage.result && (
                  <div className="flex flex-1 flex-col items-center justify-center gap-3 py-10 text-center">
                    <Loader2 size={22} className="animate-spin text-comic-yellow" />
                    <p className="text-[12px] text-mist/60">{t('watcher.translating')}</p>
                  </div>
                )}

                {activePage.result ? (
                  <div className="mt-3">
                    <TranslationView
                      result={activePage.result}
                      cached={activePage.cached}
                      glossary={session?.glossary ?? []}
                      characters={session?.charactersMet ?? []}
                      onRemoveTerm={(source) => session && removeGlossaryEntry(session.id, source)}
                      onRemoveCharacter={(name) => session && removeCharacter(session.id, name)}
                    />
                    <div className="mt-3 flex flex-wrap gap-2 border-t border-line/50 pt-3">
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        onClick={() => {
                          setMode('ask')
                          focusComposer()
                        }}
                      >
                        <MessagesSquare size={12} />
                        {t('watcher.askAbout')}
                      </button>
                      <button type="button" className="btn btn-ghost btn-sm" onClick={() => galleryRef.current?.click()}>
                        <Plus size={11} />
                        {t('watcher.addPage')}
                      </button>
                    </div>
                  </div>
                ) : (
                  activePage.status !== 'translating' &&
                  activePage.status !== 'error' && (
                    <div className="flex flex-1 flex-col items-center justify-center py-10 text-center">
                      <ScanText size={22} className="text-mist/35" />
                      <p className="mt-2 text-[12px] text-mist/55">{t('watcher.translateHint')}</p>
                    </div>
                  )
                )}
              </div>
            ) : (
              <div className="flex min-h-0 flex-1 flex-col pt-3">
                <div className="flex-1 space-y-3.5 overflow-y-auto pb-3">
                  {visibleMessages.length === 0 && !thinking && (
                    <div className="flex flex-col items-center justify-center px-2 py-8 text-center">
                      <Sigil size={38} />
                      <p className="mt-3 max-w-xs text-[12px] leading-relaxed text-mist/60">
                        {t('watcher.askEmpty')}
                      </p>
                      <div className="mt-3 flex flex-wrap justify-center gap-1.5">
                        {[t('ask.suggestionWho'), t('ask.suggestionExpression'), t('ask.suggestionObject')].map(
                          (suggestionText) => (
                            <button
                              key={suggestionText}
                              type="button"
                              className="chip !normal-case !tracking-normal hover:border-comic-yellow/40 hover:text-comic-yellow"
                              onClick={() => suggestion(suggestionText)}
                            >
                              <Sparkles size={9} />
                              {suggestionText}
                            </button>
                          ),
                        )}
                      </div>
                    </div>
                  )}

                  {visibleMessages.map((message) => (
                    <AskMessageView
                      key={message.id}
                      message={message}
                      onSuggestion={suggestion}
                      onAttach={() => galleryRef.current?.click()}
                      onRephrase={focusComposer}
                    />
                  ))}

                  {thinking && (
                    <div className="flex items-center gap-2 text-[11px] text-mist/55">
                      <Loader2 size={13} className="animate-spin text-magenta" />
                      {t('ask.thinking')}
                    </div>
                  )}
                  <div ref={pageEndRef} />
                </div>

                {visibleMessages.length > 0 && (
                  <button
                    type="button"
                    className="mb-2 self-start text-[9.5px] text-mist/40 underline-offset-4 hover:text-star hover:underline"
                    onClick={() => startConversation()}
                  >
                    {t('ask.newChat')}
                  </button>
                )}

                <div className="border-t border-line/50 pt-2.5">
                  <div className="flex items-end gap-1.5">
                    <button
                      type="button"
                      className="icon-btn mb-0.5 h-8 w-8 shrink-0"
                      onClick={() => galleryRef.current?.click()}
                      aria-label={t('ask.attach')}
                    >
                      <Paperclip size={15} />
                    </button>
                    <textarea
                      ref={composerRef}
                      value={input}
                      onChange={(event) => setInput(event.target.value)}
                      onKeyDown={(event) => {
                        if (event.key === 'Enter' && !event.shiftKey) {
                          event.preventDefault()
                          void send()
                        }
                      }}
                      rows={1}
                      maxLength={1200}
                      placeholder={t('watcher.askPlaceholder')}
                      className="field max-h-28 min-h-[38px] flex-1 resize-none !rounded-xl !py-2 text-[12px]"
                      aria-label={t('watcher.askPlaceholder')}
                    />
                    <button
                      type="button"
                      className="mb-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-magenta text-ink disabled:opacity-35"
                      onClick={() => void send()}
                      disabled={thinking || !input.trim()}
                      aria-label={t('ask.send')}
                    >
                      {thinking ? <Loader2 size={15} className="animate-spin" /> : <ArrowUp size={16} />}
                    </button>
                  </div>
                  {translationText && (
                    <button
                      type="button"
                      className="mt-1.5 inline-flex items-center gap-1 text-[9px] text-mist/40 hover:text-comic-yellow"
                      onClick={() => setMode('translate')}
                    >
                      <BookOpenText size={9} />
                      {t('watcher.translationReady')}
                    </button>
                  )}
                </div>
              </div>
            )}
          </section>
        </div>
      )}

      <Modal
        open={viewerOpen && Boolean(activePage)}
        onClose={() => setViewerOpen(false)}
        title={t('watcher.page', { n: activePage ? pages.indexOf(activePage) + 1 : 1 })}
        size="lg"
      >
        {activePage && (
          <img
            src={activePage.previewUrl}
            alt={t('watcher.page', { n: pages.indexOf(activePage) + 1 })}
            className="mx-auto h-auto max-h-[78vh] w-auto max-w-full rounded-lg object-contain"
          />
        )}
      </Modal>
    </div>
  )
}



