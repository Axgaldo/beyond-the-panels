import { useEffect, useRef, useState } from 'react'
import {
  ArrowUp,
  BookMarked,
  Camera,
  Check,
  ImagePlus,
  Loader2,
  Paperclip,
  Pencil,
  Plus,
  RefreshCcw,
  ScanText,
  Sparkles,
  Trash2,
  History,
  X,
} from 'lucide-react'
import { Link, useSearchParams } from 'react-router-dom'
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
import { questionNeedsVision } from '@/watcher/vision'
import {
  appendMessageToConversation,
  createConversationId,
  deleteConversationWithCleanup,
  drainConversationWrites,
  ensureConversation,
  formatConversationDate,
  listConversations,
  loadConversation,
  renameConversation,
  updateConversation,
  type ConversationPageRecord,
  type ConversationSummary,
} from '@/watcher/conversations'
import { askWatcher, translatePage, warmUpWatcher, WatcherApiError } from '@/watcher/api'
import { watcherErrorCode, watcherErrorKey } from '@/watcher/errors'
import { getCachedTranslation, putCachedTranslation } from '@/watcher/translationCache'
import { blobToDataUrl, getPageImage, prepareImage, savePageImage } from '@/watcher/image'
import { getComic, getComicCover, listComics } from '@/library/comics'
import type { ComicEntry } from '@/library/types'
import { useActiveSession, useSessionStore, sessionGlossaryHash } from '@/store/sessions'
import { usePrefsStore } from '@/store/prefs'
import { useUsageStore } from '@/store/usage'
import { notify } from '@/store/toast'

type PageStatus = 'ready' | 'translating' | 'done' | 'error'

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

export default function WatcherPage() {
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
  const pagesRef = useRef<PageItem[]>([])
  const digestsRef = useRef<Record<string, string>>({})
  const lastSentImageRef = useRef<Set<string>>(new Set())
  // Single source of truth for the active conversation id. A ref is readable
  // synchronously, so two lookups in the same tick cannot mint different ids
  // (the cause of the old ghost "Sin título" records); the state copy below
  // only feeds rendering.
  const conversationIdRef = useRef('')
  const threadRef = useRef<HTMLDivElement | null>(null)
  const bootstrappedRef = useRef(false)
  const userTouchedRef = useRef(false)
  // Object URLs for comic covers must be revoked; the ref always mirrors the
  // latest URL so a replacement or unmount cannot leak blobs.
  const comicThumbRef = useRef<string | null>(null)
  const comicThumbRequestRef = useRef<string | null>(null)
  const pickerCoversRef = useRef<Record<string, string>>({})
  const pickerRequestRef = useRef(0)

  const [pages, setPages] = useState<PageItem[]>([])
  const [activeKey, setActiveKey] = useState<string | null>(null)
  const [targetLanguage, setTargetLanguage] = useState<TranslationLanguage>(defaultTarget)
  const [translationOpen, setTranslationOpen] = useState(false)
  const [messages, setMessages] = useState<ChatMessage[]>([])
  const [conversationId, setConversationId] = useState<string>('')
  const [conversations, setConversations] = useState<ConversationSummary[]>([])
  const [historyOpen, setHistoryOpen] = useState(false)
  const [chatFilter, setChatFilter] = useState('')
  const [renaming, setRenaming] = useState<{ id: string; title: string } | null>(null)
  const [input, setInput] = useState('')
  const [thinking, setThinking] = useState(false)
  const sendingRef = useRef(false)
  const [processingAll, setProcessingAll] = useState(false)
  const [dragging, setDragging] = useState(false)
  const [viewerOpen, setViewerOpen] = useState(false)
  const [addPageOpen, setAddPageOpen] = useState(false)
  const [comic, setComic] = useState<ComicEntry | null>(null)
  const [comicThumbUrl, setComicThumbUrl] = useState<string | null>(null)
  const [comicPickerOpen, setComicPickerOpen] = useState(false)
  const [pickerComics, setPickerComics] = useState<ComicEntry[]>([])
  const [pickerCovers, setPickerCovers] = useState<Record<string, string>>({})
  const [searchParams, setSearchParams] = useSearchParams()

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

  const activateConversation = (id: string) => {
    conversationIdRef.current = id
    setConversationId(id)
  }

  const currentConversationId = (): string => {
    if (conversationIdRef.current) return conversationIdRef.current
    const id = createConversationId()
    conversationIdRef.current = id
    setConversationId(id)
    return id
  }

  /**
   * Load (or clear) the cover thumbnail for the linked comic. The request id is
   * tracked so a slow cover for a previous comic cannot overwrite a newer one.
   */
  const loadComicThumb = async (id: string | null) => {
    comicThumbRequestRef.current = id
    const previous = comicThumbRef.current
    comicThumbRef.current = null
    setComicThumbUrl(null)
    if (previous) URL.revokeObjectURL(previous)
    if (!id) return
    const blob = await getComicCover(id)
    if (!blob || comicThumbRequestRef.current !== id) return
    const url = URL.createObjectURL(blob)
    comicThumbRef.current = url
    setComicThumbUrl(url)
  }

  const revokePickerCovers = () => {
    for (const url of Object.values(pickerCoversRef.current)) URL.revokeObjectURL(url)
    pickerCoversRef.current = {}
    setPickerCovers({})
  }

  const openComicPicker = () => {
    setComicPickerOpen(true)
    const request = ++pickerRequestRef.current
    void (async () => {
      const list = await listComics()
      if (pickerRequestRef.current !== request) return
      setPickerComics(list)
      revokePickerCovers()
      const covers: Record<string, string> = {}
      for (const entry of list) {
        if (pickerRequestRef.current !== request) break
        const blob = await getComicCover(entry.id)
        if (blob) covers[entry.id] = URL.createObjectURL(blob)
      }
      if (pickerRequestRef.current !== request) {
        for (const url of Object.values(covers)) URL.revokeObjectURL(url)
        return
      }
      pickerCoversRef.current = covers
      setPickerCovers(covers)
    })()
  }

  const closeComicPicker = () => {
    // Invalidate any in-flight cover load so it cannot create orphan URLs.
    pickerRequestRef.current += 1
    setComicPickerOpen(false)
    revokePickerCovers()
  }

  const clearComicAttached = () => {
    setComic(null)
    void loadComicThumb(null)
    void updateConversation(currentConversationId(), { comicId: null })
  }

  /** Link this conversation to a library entry (or detach with `null`). */
  const attachComic = async (entry: ComicEntry | null) => {
    if (!entry) {
      setComic(null)
      await loadComicThumb(null)
      void updateConversation(currentConversationId(), { comicId: null })
      closeComicPicker()
      return
    }
    setComic(entry)
    await loadComicThumb(entry.id)
    void updateConversation(currentConversationId(), { comicId: entry.id })
    closeComicPicker()
  }

  const persistPages = (list: PageItem[]) => {
    const seen = new Set<string>()
    const records: ConversationPageRecord[] = []
    for (const page of list) {
      if (seen.has(page.imageId)) continue
      seen.add(page.imageId)
      records.push({ imageId: page.imageId, createdAt: Date.now() })
    }
    void updateConversation(currentConversationId(), { pages: records })
  }

  /**
   * Pages live in IndexedDB as blobs; the conversation only stores their ids.
   * Restoring rebuilds the data URL (for re-sending) and the preview URL, and
   * reuses the cached translation so a reload costs no tokens.
   */
  const restorePages = async (records: ConversationPageRecord[]): Promise<PageItem[]> => {
    const items: PageItem[] = []
    const seen = new Set<string>()
    for (const [index, record] of records.entries()) {
      if (seen.has(record.imageId)) continue
      seen.add(record.imageId)
      const stored = await getPageImage(record.imageId)
      if (!stored) continue
      const [dataUrl, cached] = await Promise.all([
        blobToDataUrl(stored.blob),
        getCachedTranslation(record.imageId, targetLanguage),
      ])
      items.push({
        key: `page-${record.imageId}-${index}`,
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
    sentImages: string[]
    comicId?: string
  }) => {
    resetPages()
    setTranslationOpen(false)
    setMessages(data.messages)
    activateConversation(data.id)
    digestsRef.current = { ...data.digests }
    lastSentImageRef.current = new Set(data.sentImages)
    const restored = await restorePages(data.pages)
    pagesRef.current = restored
    setPages(restored)
    setActiveKey(restored[0]?.key ?? null)
    // The comic chip follows the conversation. Resolve after the thread is
    // restored so a deleted library entry simply leaves the chat unlinked.
    if (data.comicId) {
      const entry = await getComic(data.comicId)
      if (entry) {
        setComic(entry)
        await loadComicThumb(entry.id)
      } else {
        setComic(null)
        void loadComicThumb(null)
      }
    } else {
      setComic(null)
      void loadComicThumb(null)
    }
  }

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
      // A fast reader can attach a page or send a message before IndexedDB
      // answers; never let the bootstrap overwrite that.
      if (bootstrappedRef.current || userTouchedRef.current) {
        setConversations(await listConversations())
        return
      }
      bootstrappedRef.current = true
      if (found) {
        await applyConversation(found)
      } else {
        activateConversation(createConversationId())
      }
      const list = await listConversations()
      if (!cancelled) setConversations(list)
    })
    return () => {
      cancelled = true
    }
  }, [])

  useEffect(() => {
    // A "recent chats" deep link from Home (?chat=<id>): open that
    // conversation instead of the most recent one, then drop the param so a
    // later reload returns to normal behaviour.
    const chatId = searchParams.get('chat')
    if (!chatId) return
    userTouchedRef.current = true
    void (async () => {
      await drainConversationWrites(chatId)
      const data = await loadConversation(chatId)
      if (data) await applyConversation(data)
      setSearchParams({}, { replace: true })
    })()
    // Runs once per mount; the param is removed immediately after.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    // "Preguntar al Vigilante" from the library (?comic=<id>): start a fresh
    // conversation already linked to that comic. The metadata is confirmed
    // context, never a reading position, so the spoiler gate still applies.
    const comicId = searchParams.get('comic')
    if (!comicId) return
    userTouchedRef.current = true
    void (async () => {
      const entry = await getComic(comicId)
      if (entry) {
        resetPages()
        setMessages([])
        setTranslationOpen(false)
        activateConversation(createConversationId())
        setComic(entry)
        await loadComicThumb(entry.id)
        void updateConversation(currentConversationId(), { comicId: entry.id })
      }
      setSearchParams({}, { replace: true })
    })()
    // Runs once per mount; the param is removed immediately after.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    return () => {
      // Invalidate in-flight cover loads so they cannot create orphan URLs.
      comicThumbRequestRef.current = null
      pickerRequestRef.current += 1
      for (const page of pagesRef.current) URL.revokeObjectURL(page.previewUrl)
      if (comicThumbRef.current) URL.revokeObjectURL(comicThumbRef.current)
      for (const url of Object.values(pickerCoversRef.current)) URL.revokeObjectURL(url)
    }
  }, [])

  useEffect(() => {
    const thread = threadRef.current
    if (thread) thread.scrollTo({ top: thread.scrollHeight, behavior: 'smooth' })
  }, [messages.length, thinking])

  // The translation card lives at the top of the thread now: bring it into
  // view when it opens instead of leaving the reader at the last message.
  useEffect(() => {
    if (!translationOpen) return
    const thread = threadRef.current
    if (thread) thread.scrollTo({ top: 0, behavior: 'smooth' })
  }, [translationOpen])

  const activePage = pages.find((page) => page.key === activeKey) ?? pages[0]
  // Without an attached page there is nothing to filter: show the whole thread.
  const visibleMessages = activePage
    ? messages.filter((message) => !message.imageId || message.imageId === activePage.imageId)
    : messages

  const addFiles = async (files: FileList | File[]) => {
    userTouchedRef.current = true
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
        if (pagesRef.current.some((existing) => existing.imageId === prepared.id) || created.some((existing) => existing.imageId === prepared.id)) {
          continue
        }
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
      const nextSentImages = [...lastSentImageRef.current].filter((imageId) => imageId !== page.imageId)
      lastSentImageRef.current = new Set(nextSentImages)
      void updateConversation(currentConversationId(), {
        pages: remaining.map((item) => ({ imageId: item.imageId, createdAt: Date.now() })),
        digests: nextDigests,
        sentImages: nextSentImages,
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
    const nextSentImages = [...lastSentImageRef.current]
    void updateConversation(currentConversationId(), {
      digests: nextDigests,
      sentImages: nextSentImages,
    })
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
        setTranslationOpen(true)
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
      setTranslationOpen(true)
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

  /**
   * Append to the visible thread and persist the message. The id comes from
   * the caller (the conversation where the question was asked); the stored
   * record is read inside the write queue, so nothing is lost even when the
   * reader switches chats mid-flight or two appends land in the same tick.
   */
  const appendMessage = (message: ChatMessage, id: string = currentConversationId()) => {
    setMessages((current) => [...current, message])
    void appendMessageToConversation(id, message).then(async () => {
      setConversations(await listConversations())
    })
  }

  const send = async (override?: string) => {
    if (thinking || sendingRef.current) return
    const question = (override ?? input).trim()
    if (!question) return
    userTouchedRef.current = true
    sendingRef.current = true

    const current =
      session ?? ensureSession(defaultReveal, t('reading.unnamed'))
    const page = activePage
    const pageMessages = visibleMessages
    // Everything below belongs to the conversation where the question is
    // asked. If the reader switches chats while the Watcher thinks, the
    // answer is parked in that conversation instead of leaking into the
    // thread currently on screen.
    const askConversationId = currentConversationId()
    const askDigests = { ...digestsRef.current }
    const askSentImages = new Set(lastSentImageRef.current)
    const stillAsking = () => conversationIdRef.current === askConversationId
    const needsVision = Boolean(page) && (!page.result || questionNeedsVision(question))
    const includeImage = Boolean(page) && needsVision && !askSentImages.has(page.imageId)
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
    appendMessage(userMessage, askConversationId)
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
        askConversationId,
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

      // Reader-confirmed library metadata: it names the work, never a reading
      // position. The spoiler gate receives the same inputs as before.
      const comicContext = comic
        ? [
            `Título: ${comic.title}`,
            comic.year ? `Año: ${comic.year}` : '',
            comic.publisher ? `Editorial: ${comic.publisher}` : '',
            comic.series ? `Serie/Colección: ${comic.series}` : '',
            comic.artists.length
              ? `Artistas: ${comic.artists.map((a) => `${a.name} (${a.role})`).join(', ')}`
              : '',
            comic.characters.length ? `Personajes: ${comic.characters.join(', ')}` : '',
            comic.notes ? `Notas del lector: ${comic.notes}` : '',
            comic.originalSeries ? `Obra original: ${comic.originalSeries}` : '',
          ]
            .filter(Boolean)
            .join(' · ')
        : undefined

      const response = await askWatcher({
        question,
        image: includeImage && page ? page.dataUrl : undefined,
        translationSummary: requestTranslation,
        pageDigest: includeImage ? undefined : digest,
        comicContext,
        session: current,
        recentTurns,
      })

      if (response.usage.neurons > 0) recordUsage(response.usage)

      const answerMessage: ChatMessage = {
        id: newMessageId(),
        role: 'watcher',
        text: response.answer.answer,
        createdAt: Date.now(),
        imageId: page?.imageId,
        answer: response.answer,
        gate: response.gate,
        neurons: response.usage.neurons,
      }
      if (stillAsking()) {
        appendMessage(answerMessage, askConversationId)
      } else {
        void appendMessageToConversation(askConversationId, answerMessage).then(async () => {
          setConversations(await listConversations())
        })
        notify(t('watcher.answerParked'))
      }

      if (includeImage && response.gate.decision === 'answer' && page) {
        askSentImages.add(page.imageId)
        void updateConversation(askConversationId, { sentImages: [...askSentImages] })
        if (stillAsking()) lastSentImageRef.current = new Set(askSentImages)
      }

      if (response.gate.decision === 'answer' && response.answer.answer) {
        const nextDigest = digestFromAnswer(response.answer, translationText)
        if (nextDigest && page) {
          const nextDigests = { ...askDigests, [page.imageId]: nextDigest }
          if (stillAsking()) digestsRef.current = nextDigests
          void updateConversation(askConversationId, { digests: nextDigests })
        }
      }
      console.info('[watcher] ask timing', {
        ...response.meta.timings,
        promptTokens: response.usage.promptTokens,
        completionTokens: response.usage.completionTokens,
        usedImage: response.meta.usedImage,
      })
    } catch (error) {
      const errorMessage: ChatMessage = {
        id: newMessageId(),
        role: 'watcher',
        text: t(watcherErrorKey(error)),
        createdAt: Date.now(),
        imageId: page?.imageId,
        error: true,
        errorCode: error instanceof WatcherApiError ? error.code : undefined,
      }
      if (stillAsking()) {
        appendMessage(errorMessage, askConversationId)
      } else {
        void appendMessageToConversation(askConversationId, errorMessage).then(async () => {
          setConversations(await listConversations())
        })
      }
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
    userTouchedRef.current = true
    resetPages()
    setTranslationOpen(false)
    setMessages([])
    setComic(null)
    void loadComicThumb(null)
    activateConversation(createConversationId())
    setHistoryOpen(false)
  }

  const openConversation = async (id: string) => {
    userTouchedRef.current = true
    setHistoryOpen(false)
    if (id === conversationIdRef.current) return
    // Let any in-flight writes for that conversation settle before reading.
    await drainConversationWrites(id)
    const data = await loadConversation(id)
    if (!data) return
    await applyConversation(data)
  }

  const removeConversation = async (id: string) => {
    // The queued delete also removes page images no other conversation uses.
    await deleteConversationWithCleanup(id)
    const rest = await listConversations()
    setConversations(rest)
    if (id !== conversationIdRef.current) return
    if (rest[0]) {
      await drainConversationWrites(rest[0].id)
      const data = await loadConversation(rest[0].id)
      if (data) {
        await applyConversation(data)
        return
      }
    }
    startConversation()
  }

  const visibleConversations = chatFilter.trim()
    ? conversations.filter((conversation) =>
        conversation.title.toLowerCase().includes(chatFilter.trim().toLowerCase()),
      )
    : conversations

  const conversationItems = (
    <ul className="space-y-0.5">
      {visibleConversations.length === 0 && (
        <li className="px-2 py-3 text-[11px] text-mist/45">
          {conversations.length === 0 ? t('watcher.noChats') : t('common.noResults')}
        </li>
      )}
      {visibleConversations.map((conversation) => (
        <li
          key={conversation.id}
          className={`flex items-center gap-0.5 rounded-lg ${
            conversation.id === conversationId ? 'bg-white/[0.06]' : ''
          }`}
        >
          <button
            type="button"
            className="min-w-0 flex-1 px-2 py-2 text-left"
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
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md text-mist/35 hover:bg-cyan-300/10 hover:text-cyan-200"
            aria-label={t('watcher.renameChat')}
            title={t('watcher.renameChat')}
            onClick={() => setRenaming({ id: conversation.id, title: conversation.title })}
          >
            <Pencil size={11} />
          </button>
          <button
            type="button"
            className="mr-1 flex h-9 w-9 shrink-0 items-center justify-center rounded-md text-mist/35 hover:bg-rose-300/10 hover:text-rose-200"
            aria-label={t('watcher.deleteChat')}
            title={t('watcher.deleteChat')}
            onClick={() => void removeConversation(conversation.id)}
          >
            <Trash2 size={12} />
          </button>
        </li>
      ))}
    </ul>
  )

  return (
    <div className="mx-auto flex min-h-0 w-full max-w-6xl flex-1 flex-col">
      <div className="grid min-h-0 flex-1 gap-4 lg:grid-cols-[250px_minmax(0,1fr)]">
        <aside className="hidden min-h-0 lg:block">
          <div className="panel flex h-full flex-col p-2">
            <button
              type="button"
              className="btn btn-secondary btn-sm w-full justify-start"
              onClick={startConversation}
            >
              <Plus size={12} />
              {t('watcher.newChat')}
            </button>
            <input
              type="search"
              value={chatFilter}
              onChange={(event) => setChatFilter(event.target.value)}
              placeholder={t('watcher.chatSearch')}
              className="field mt-1 !min-h-9 !py-1.5 !text-[11px]"
              aria-label={t('watcher.chatSearch')}
            />
            <div className="mt-1 min-h-0 flex-1 overflow-y-auto">{conversationItems}</div>
          </div>
        </aside>

        <div className="flex min-h-0 min-w-0 flex-col gap-2">
          <header className="flex items-center justify-between gap-2 px-1">
            <h1 className="font-display text-[clamp(1.35rem,4.5vw,2.4rem)] leading-tight text-star">
              {t('home.watcherTitle')}
            </h1>
            <div className="flex shrink-0 items-center gap-2">
              <SpoilerShieldChip />
              {comic ? (
                <span className="flex min-w-0 max-w-[30vw] items-center gap-1 rounded-full border border-line/60 bg-white/[0.04] py-0.5 pl-1 pr-0.5 sm:max-w-[15rem]">
                  {comicThumbUrl ? (
                    <img
                      src={comicThumbUrl}
                      alt={t('library.coverAlt', { title: comic.title })}
                      className="h-6 w-5 shrink-0 rounded object-cover"
                    />
                  ) : (
                    <span className="flex h-6 w-5 shrink-0 items-center justify-center text-comic-yellow">
                      <BookMarked size={13} />
                    </span>
                  )}
                  <span
                    className="min-w-0 truncate text-[10px] text-star"
                    title={t('watcher.comicAttached', { title: comic.title })}
                  >
                    {t('watcher.comicAttached', { title: comic.title })}
                  </span>
                  <button
                    type="button"
                    className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-mist/50 hover:bg-rose-300/10 hover:text-rose-200"
                    onClick={clearComicAttached}
                    aria-label={t('watcher.comicNone')}
                    title={t('watcher.comicNone')}
                  >
                    <X size={11} />
                  </button>
                </span>
              ) : (
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  onClick={openComicPicker}
                  aria-label={t('watcher.attachComic')}
                  title={t('watcher.attachComic')}
                >
                  <BookMarked size={12} />
                  <span className="hidden min-[430px]:inline">{t('watcher.attachComic')}</span>
                </button>
              )}
              {session && (
                <span
                  className="chip hidden !text-[8.5px] min-[430px]:inline-flex"
                  title={t('watcher.contextHint')}
                >
                  {t('watcher.contextChip')}
                </span>
              )}
              <button
                type="button"
                className="btn btn-secondary btn-sm min-h-9 lg:hidden"
                onClick={() => setHistoryOpen(true)}
                aria-label={t('watcher.history')}
                title={t('watcher.history')}
              >
                <History size={14} />
                <span className="hidden min-[430px]:inline">{t('watcher.history')}</span>
                {conversations.length > 0 && (
                  <span className="rounded-full bg-comic-yellow px-1.5 text-[9px] font-bold text-ink">
                    {conversations.length}
                  </span>
                )}
              </button>
            </div>
          </header>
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

      {activePage ? (
        <div className="panel shrink-0 p-2">
          <div className="flex items-center gap-2">
            <button
              type="button"
              className="h-12 w-9 shrink-0 overflow-hidden rounded-lg bg-black/30"
              onClick={() => setViewerOpen(true)}
              aria-label={t('watcher.viewPage')}
            >
              <img
                src={activePage.previewUrl}
                alt={t('watcher.page', { n: pages.indexOf(activePage) + 1 })}
                className="h-full w-full object-cover"
              />
            </button>
            <div className="min-w-0 flex-1">
              <div className="flex min-w-0 items-center gap-1.5 overflow-hidden">
                <span className="shrink-0 whitespace-nowrap text-[11px] font-semibold text-star">
                  {t('watcher.page', { n: pages.indexOf(activePage) + 1 })}
                </span>
                {activePage.result && (
                  <span className="chip chip-amber shrink-0">{t('watcher.translated')}</span>
                )}
                {activePage.status === 'translating' && (
                  <span className="inline-flex items-center gap-1 text-[9px] text-comic-yellow">
                    <Loader2 size={9} className="animate-spin" />
                    {t('watcher.translating')}
                  </span>
                )}
              </div>
              <p className="mt-0.5 truncate text-[9px] text-mist/40">{t('watcher.tapToZoom')}</p>
            </div>
            <button
              type="button"
              className="btn btn-primary btn-sm shrink-0"
              onClick={focusComposer}
            >
              <Sparkles size={11} />
              {t('watcher.askAbout')}
            </button>
          </div>

          <div className="no-scrollbar mt-1.5 flex items-center gap-1.5 overflow-x-auto border-t border-line/50 pt-1.5">
            <button
              type="button"
              className="btn btn-ghost btn-sm shrink-0"
              onClick={() => {
                if (activePage.result) setTranslationOpen((open) => !open)
                else void translateOne(activePage.key)
              }}
              disabled={activePage.status === 'translating'}
            >
              <ScanText size={11} />
              {activePage.status === 'translating'
                ? t('watcher.translating')
                : activePage.result
                  ? translationOpen
                    ? t('watcher.hideTranslation')
                    : t('watcher.showTranslation')
                  : t('watcher.translateAction')}
            </button>
            <select
              value={targetLanguage}
              onChange={(event) => setTargetLanguage(event.target.value as TranslationLanguage)}
              className="field field-select min-h-9 !w-auto shrink-0 !py-1 !text-[16px] sm:!text-[11px]"
              aria-label={t('quick.targetLanguage')}
            >
              {TRANSLATION_LANGUAGES.map((code) => (
                <option key={code} value={code}>
                  {LANGUAGE_NAMES[code]}
                </option>
              ))}
            </select>
            <button
              type="button"
              className="icon-btn h-9 w-9"
              onClick={() => rescanPage(activePage)}
              aria-label={t('watcher.rescan')}
              title={t('watcher.rescan')}
            >
              <RefreshCcw size={12} />
            </button>
            <button
              type="button"
              className="icon-btn h-9 w-9"
              onClick={() => setAddPageOpen(true)}
              aria-label={t('watcher.addPage')}
              title={t('watcher.addPage')}
            >
              <Plus size={12} />
            </button>
            {pages.length > 1 && (
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={() => void translateAll()}
                disabled={processingAll}
              >
                {processingAll && <Loader2 size={11} className="animate-spin" />}
                {t('watcher.translateAll')}
              </button>
            )}
            <button
              type="button"
              className="icon-btn ml-auto h-9 w-9 text-rose-200/70"
              onClick={() => removePage(activePage.key)}
              aria-label={t('watcher.removePage')}
              title={t('watcher.removePage')}
            >
              <Trash2 size={12} />
            </button>
          </div>

          {pages.length > 1 && (
            <div className="no-scrollbar mt-1.5 flex gap-1.5 overflow-x-auto">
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
        </div>
      ) : (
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
          className={`panel shrink-0 flex items-center gap-2.5 p-2 ${
            dragging ? 'border-comic-yellow/60' : ''
          }`}
        >
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white/[0.04] text-mist">
            <ImagePlus size={17} strokeWidth={1.6} />
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-[11.5px] font-semibold text-star">{t('watcher.uploadTitle')}</p>
            <p className="text-[10px] leading-tight text-mist/45">{t('watcher.uploadHintShort')}</p>
          </div>
          <button
            type="button"
            className="btn btn-secondary btn-sm min-h-10"
            onClick={() => galleryRef.current?.click()}
          >
            <ImagePlus size={12} />
            {t('watcher.choose')}
          </button>
          <button
            type="button"
            className="icon-btn h-10 w-10"
            onClick={() => cameraRef.current?.click()}
            aria-label={t('watcher.take')}
          >
            <Camera size={15} />
          </button>
        </div>
      )}

      {activePage?.status === 'error' && (
        <div className="panel shrink-0 flex flex-wrap items-center gap-2 border-rose-300/20 bg-rose-300/[0.04] p-3">
          <p className="min-w-0 flex-1 text-[11.5px] text-rose-100/80">
            {t(activePage.errorKey ?? 'errors.generic')}
          </p>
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
      )}

      <section className="panel relative flex min-h-0 flex-1 flex-col overflow-hidden">
        {/* The Watcher watches over the thread itself: a faint cosmic eye. */}
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-0 flex items-center justify-center opacity-[0.08]"
        >
          <Sigil size={260} />
        </span>
        <div
          ref={threadRef}
          className="relative z-10 flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto p-3"
        >
          {activePage?.result && translationOpen && (
            <div className="panel-soft p-3">
              <TranslationView
                result={activePage.result}
                cached={activePage.cached}
                glossary={session?.glossary ?? []}
                characters={session?.charactersMet ?? []}
                onRemoveTerm={(source) => session && removeGlossaryEntry(session.id, source)}
                onRemoveCharacter={(name) => session && removeCharacter(session.id, name)}
              />
            </div>
          )}

          {visibleMessages.length === 0 && !thinking && (
            <div className="flex flex-col items-center justify-center px-2 py-6 text-center">
              <Sigil size={34} />
              <p className="mt-3 max-w-xs text-[12px] leading-relaxed text-mist/60">
                {activePage ? t('watcher.askEmpty') : t('watcher.generalHint')}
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
              onAttach={() => setAddPageOpen(true)}
              onRephrase={focusComposer}
            />
          ))}

          {thinking && (
            <div className="flex items-center gap-2 text-[11px] text-mist/55">
              <Loader2 size={13} className="animate-spin text-magenta" />
              {t('ask.thinking')}
            </div>
          )}
        </div>

        <div className="relative z-10 border-t border-line/50 p-3">
          <div className="flex items-end gap-1.5">
            <button
              type="button"
              className="icon-btn mb-0.5 h-11 w-11 shrink-0"
              onClick={() => setAddPageOpen(true)}
              aria-label={t('ask.attach')}
            >
              <Paperclip size={17} />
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
              className="field max-h-28 min-h-11 flex-1 resize-none !rounded-xl !py-2.5 text-[16px] sm:text-[12px]"
              aria-label={t('watcher.askPlaceholder')}
            />
            <button
              type="button"
              className="mb-0.5 flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-magenta text-ink disabled:opacity-35"
              onClick={() => void send()}
              disabled={thinking || !input.trim()}
              aria-label={t('ask.send')}
            >
              {thinking ? <Loader2 size={17} className="animate-spin" /> : <ArrowUp size={18} />}
            </button>
          </div>
        </div>
      </section>
        </div>
      </div>

      <Modal
        open={historyOpen}
        onClose={() => setHistoryOpen(false)}
        title={t('watcher.history')}
        size="sm"
      >
        <button
          type="button"
          className="btn btn-secondary btn-sm w-full justify-start"
          onClick={startConversation}
        >
          <Plus size={12} />
          {t('watcher.newChat')}
        </button>
        <input
          type="search"
          value={chatFilter}
          onChange={(event) => setChatFilter(event.target.value)}
          placeholder={t('watcher.chatSearch')}
          className="field mt-2 !min-h-9 !py-1.5 !text-[11px]"
          aria-label={t('watcher.chatSearch')}
        />
        <div className="mt-2 max-h-[55vh] overflow-y-auto">{conversationItems}</div>
      </Modal>

      <Modal
        open={renaming !== null}
        onClose={() => setRenaming(null)}
        title={t('watcher.renameChat')}
        size="sm"
      >
        <input
          className="field"
          value={renaming?.title ?? ''}
          onChange={(event) =>
            setRenaming((current) => (current ? { ...current, title: event.target.value } : current))
          }
          maxLength={64}
          placeholder={t('watcher.untitled')}
          aria-label={t('watcher.renameChat')}
        />
        <div className="mt-3 flex justify-end gap-2">
          <button type="button" className="btn btn-secondary btn-sm" onClick={() => setRenaming(null)}>
            {t('common.cancel')}
          </button>
          <button
            type="button"
            className="btn btn-primary btn-sm"
            disabled={!renaming?.title.trim()}
            onClick={() => {
              if (!renaming) return
              const target = renaming
              setRenaming(null)
              void renameConversation(target.id, target.title).then(async () => {
                setConversations(await listConversations())
              })
            }}
          >
            {t('common.save')}
          </button>
        </div>
      </Modal>

      <Modal
        open={addPageOpen}
        onClose={() => setAddPageOpen(false)}
        title={t('watcher.addPage')}
        size="sm"
      >
        <p className="text-[12px] leading-relaxed text-mist/60">{t('watcher.addPageHint')}</p>
        <div className="mt-4 grid gap-2">
          <button
            type="button"
            autoFocus
            className="btn btn-primary w-full justify-center"
            onClick={() => {
              setAddPageOpen(false)
              cameraRef.current?.click()
            }}
          >
            <Camera size={15} />
            {t('watcher.take')}
          </button>
          <button
            type="button"
            className="btn btn-secondary w-full justify-center"
            onClick={() => {
              setAddPageOpen(false)
              galleryRef.current?.click()
            }}
          >
            <ImagePlus size={15} />
            {t('watcher.chooseGallery')}
          </button>
        </div>
      </Modal>

      <Modal
        open={comicPickerOpen}
        onClose={closeComicPicker}
        title={t('watcher.comicPicker')}
        size="sm"
      >
        {pickerComics.length === 0 ? (
          <p className="text-[12px] leading-relaxed text-mist/60">{t('library.empty')}</p>
        ) : (
          <ul className="max-h-[55vh] space-y-1 overflow-y-auto">
            {pickerComics.map((entry) => (
              <li key={entry.id}>
                <button
                  type="button"
                  className="flex w-full items-center gap-2 rounded-lg px-2 py-2 text-left hover:bg-white/[0.06]"
                  onClick={() => void attachComic(entry)}
                >
                  {pickerCovers[entry.id] ? (
                    <img
                      src={pickerCovers[entry.id]}
                      alt={t('library.coverAlt', { title: entry.title })}
                      className="h-10 w-8 shrink-0 rounded object-cover"
                    />
                  ) : (
                    <span className="flex h-10 w-8 shrink-0 items-center justify-center rounded bg-white/[0.04] text-comic-yellow">
                      <BookMarked size={15} />
                    </span>
                  )}
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[12px] text-star">{entry.title}</span>
                    {entry.year && (
                      <span className="block text-[10px] text-mist/45">{entry.year}</span>
                    )}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}
        <div className="mt-3 flex justify-end gap-2">
          <button type="button" className="btn btn-secondary btn-sm" onClick={() => void attachComic(null)}>
            {t('watcher.comicNone')}
          </button>
        </div>
      </Modal>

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
            className="mx-auto h-auto max-h-[70dvh] w-auto max-w-full rounded-lg object-contain"
          />
        )}
      </Modal>
    </div>
  )
}








