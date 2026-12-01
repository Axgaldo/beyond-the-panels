import { useCallback, useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  ArrowUp,
  BookOpenText,
  ImagePlus,
  Loader2,
  MessageSquarePlus,
  Paperclip,
  ScanText,
  ShieldCheck,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react'
import { evaluateAskGate } from '@shared/policy'
import type { SpoilerGate, TranslationResult } from '@shared/types'
import { useI18n } from '@/i18n'
import { PageHeader } from '@/components/PageHeader'
import { Modal } from '@/components/Modal'
import { Sigil } from '@/components/Sigil'
import { RevealLevelBadge } from '@/components/RevealLevelBadge'
import { ReadingContextBar, SpoilerShieldChip } from '@/watcher/components/ReadingContextBar'
import { AskMessageView } from '@/watcher/components/AskMessage'
import type { ChatMessage } from '@/watcher/chatTypes'
import { loadChat, saveChat, clearChat } from '@/watcher/chatStorage'
import { askWatcher, WatcherApiError } from '@/watcher/api'
import { watcherErrorKey } from '@/watcher/errors'
import { getPageImageDataUrl, prepareImage, savePageImage } from '@/watcher/image'
import { usePageImageUrl } from '@/watcher/usePageImageUrl'
import { useHandoffStore } from '@/watcher/handoff'
import { useSessionStore, useActiveSession, sessionPositionLabel } from '@/store/sessions'
import { usePrefsStore } from '@/store/prefs'
import { useTodayUsage, useUsageStore } from '@/store/usage'
import { formatNeurons } from '@/lib/format'
import { notify } from '@/store/toast'

function summarizeTranslation(result: TranslationResult): string {
  const lines = [
    `Source: ${result.sourceLanguage}. Target: ${result.targetLanguage.toUpperCase()}. Order: ${result.readingDirection}.`,
  ]
  for (const bubble of result.bubbles.slice(0, 28)) {
    lines.push(
      `${bubble.order}. ${bubble.speaker ? `${bubble.speaker}: ` : ''}${bubble.original} => ${bubble.translation}`,
    )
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

function messageId(): string {
  return `msg-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`
}

export default function AskWatcherPage() {
  const { t, formatNumber } = useI18n()
  const fileInputRef = useRef<HTMLInputElement | null>(null)
  const textareaRef = useRef<HTMLTextAreaElement | null>(null)
  const bottomRef = useRef<HTMLDivElement | null>(null)
  const lastSentImageRef = useRef<string | null>(null)
  const appliedHandoffRef = useRef<number | null>(null)

  const session = useActiveSession()
  const activeSessionId = useSessionStore((state) => state.activeSessionId)
  const ensureSession = useSessionStore((state) => state.ensureSession)
  const setActive = useSessionStore((state) => state.setActive)
  const defaultReveal = usePrefsStore((state) => state.defaultRevealLevel)
  const recordUsage = useUsageStore((state) => state.record)
  const today = useTodayUsage()

  const handoff = useHandoffStore((state) => state.handoff)
  const clearHandoff = useHandoffStore((state) => state.clearHandoff)

  const [messages, setMessages] = useState<ChatMessage[]>([])
  const [input, setInput] = useState('')
  const [thinking, setThinking] = useState(false)
  const [attached, setAttached] = useState<{ imageId: string } | null>(null)
  const [translationSummary, setTranslationSummary] = useState<string | undefined>(undefined)
  const [pageDigest, setPageDigest] = useState<string | undefined>(undefined)
  const [handoffVisible, setHandoffVisible] = useState(false)
  const [newChatOpen, setNewChatOpen] = useState(false)

  const attachedUrl = usePageImageUrl(attached?.imageId)
  const position = sessionPositionLabel(session)

  useEffect(() => {
    if (!activeSessionId) {
      ensureSession(defaultReveal, t('reading.unnamed'))
    }
  }, [activeSessionId, ensureSession, defaultReveal, t])

  useEffect(() => {
    if (!handoff || handoff.createdAt === appliedHandoffRef.current) return
    appliedHandoffRef.current = handoff.createdAt
    if (handoff.sessionId !== activeSessionId) setActive(handoff.sessionId)
    setAttached({ imageId: handoff.imageId })
    setTranslationSummary(summarizeTranslation(handoff.translation))
    setPageDigest(undefined)
    lastSentImageRef.current = null
    setHandoffVisible(true)
  }, [handoff, activeSessionId, setActive])

  useEffect(() => {
    if (!session) {
      setMessages([])
      return
    }
    let cancelled = false
    const pendingHandoff = useHandoffStore.getState().handoff
    const matchingHandoff = pendingHandoff?.sessionId === session.id
    if (!matchingHandoff) {
      setMessages([])
      setAttached(null)
      setTranslationSummary(undefined)
      setPageDigest(undefined)
      setHandoffVisible(false)
      lastSentImageRef.current = null
    }
    void loadChat(session.id).then((loaded) => {
      if (cancelled) return
      setMessages(loaded)

      if (matchingHandoff) return

      const lastImage = [...loaded].reverse().find((message) => message.role === 'user' && message.imageId)
      const lastAnswer = [...loaded].reverse().find((message) => message.role === 'watcher' && message.answer)
      const lastTranslation = [...loaded]
        .reverse()
        .find((message) => message.role === 'user' && message.translation)?.translation
      if (lastImage?.imageId) {
        setAttached({ imageId: lastImage.imageId })
        lastSentImageRef.current = lastImage.imageId
      }
      if (lastTranslation) setTranslationSummary(summarizeTranslation(lastTranslation))
      const digest = digestFromAnswer(lastAnswer?.answer)
      if (digest) setPageDigest(digest)
    })
    return () => {
      cancelled = true
    }
  }, [session?.id])

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' })
  }, [messages.length, thinking])

  const focusComposer = useCallback(() => {
    textareaRef.current?.focus()
  }, [])

  const onAttachFile = async (file: File | undefined) => {
    if (!file) return
    try {
      const prepared = await prepareImage(file)
      await savePageImage(prepared)
      setAttached({ imageId: prepared.id })
      setTranslationSummary(undefined)
      setPageDigest(undefined)
      lastSentImageRef.current = null
      setHandoffVisible(false)
      clearHandoff()
    } catch {
      notify(t('errors.imageRead'), 'error')
    }
  }

  const send = async (questionOverride?: string) => {
    if (thinking) return
    const question = (questionOverride ?? input).trim()
    if (!question) return

    const current =
      session ?? useSessionStore.getState().ensureSession(defaultReveal, t('reading.unnamed'))

    const includeImage = Boolean(attached && lastSentImageRef.current !== attached.imageId)
    const requestTranslation =
      includeImage && translationSummary
        ? translationSummary
        : !pageDigest && translationSummary
          ? translationSummary
          : undefined

    const localGate: SpoilerGate = evaluateAskGate({
      question,
      hasImage: includeImage,
      hasTranslation: Boolean(requestTranslation),
      hasEstablishedPage: Boolean(pageDigest && pageDigest.length > 20),
      session: current,
    })

    const userMessage: ChatMessage = {
      id: messageId(),
      role: 'user',
      text: question,
      createdAt: Date.now(),
      imageId: attached?.imageId,
      translation: undefined,
    }

    setInput('')
    setMessages((existing) => {
      const next = [...existing, userMessage]
      void saveChat(current.id, next)
      return next
    })
    setThinking(true)

    if (localGate.decision !== 'answer') {
      const gateMessage: ChatMessage = {
        id: messageId(),
        role: 'watcher',
        text: '',
        createdAt: Date.now(),
        gate: localGate,
      }
      setMessages((existing) => {
        const next = [...existing, gateMessage]
        void saveChat(current.id, next)
        return next
      })
      setThinking(false)
      return
    }

    try {
      let imageData: string | undefined
      if (includeImage && attached) {
        imageData = await getPageImageDataUrl(attached.imageId)
        if (!imageData) {
          throw new Error('image-read-failed')
        }
      }

      const recentTurns = messages
        .slice(-4)
        .map((message) => ({
          role: message.role,
          text: message.role === 'user' ? message.text : message.answer?.answer ?? '',
        }))
        .filter((turn) => turn.text.trim().length > 0)

      const response = await askWatcher({
        question,
        image: imageData,
        translationSummary: requestTranslation,
        pageDigest: includeImage ? undefined : pageDigest,
        session: current,
        recentTurns,
      })

      if (includeImage && attached && response.gate.decision === 'answer') {
        lastSentImageRef.current = attached.imageId
      }

      if (response.usage.neurons > 0) recordUsage(response.usage)

      const watcherMessage: ChatMessage = {
        id: messageId(),
        role: 'watcher',
        text: response.answer.answer,
        createdAt: Date.now(),
        answer: response.answer,
        gate: response.gate,
        neurons: response.usage.neurons,
      }
      setMessages((existing) => {
        const next = [...existing, watcherMessage]
        void saveChat(current.id, next)
        return next
      })

      if (response.gate.decision === 'answer' && response.answer.answer) {
        const nextDigest = digestFromAnswer(response.answer, translationSummary)
        if (nextDigest) setPageDigest(nextDigest)
        setHandoffVisible(false)
        clearHandoff()
      }
    } catch (error) {
      const errorMessage: ChatMessage = {
        id: messageId(),
        role: 'watcher',
        text: t(watcherErrorKey(error)),
        createdAt: Date.now(),
        error: true,
        errorCode: error instanceof WatcherApiError ? error.code : undefined,
      }
      setMessages((existing) => {
        const next = [...existing, errorMessage]
        void saveChat(current.id, next)
        return next
      })
    } finally {
      setThinking(false)
    }
  }

  const newConversation = async () => {
    if (!session) return
    await clearChat(session.id)
    setMessages([])
    setAttached(null)
    setTranslationSummary(undefined)
    setPageDigest(undefined)
    lastSentImageRef.current = null
    setHandoffVisible(false)
    clearHandoff()
    setNewChatOpen(false)
  }

  const suggestion = (text: string) => {
    setInput(text)
    window.setTimeout(focusComposer, 20)
  }

  return (
    <div className="watcher-zone">
      <PageHeader
        eyebrow={t('brand.kicker')}
        title={t('ask.title')}
        description={t('ask.subtitle')}
        actions={
          <>
            <SpoilerShieldChip />
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => setNewChatOpen(true)}>
              <MessageSquarePlus size={13} />
              {t('ask.newChat')}
            </button>
          </>
        }
      />

      <div className="grid gap-5 xl:grid-cols-[1fr_300px]">
        <div className="min-w-0">
          {session ? (
            <ReadingContextBar session={session} />
          ) : (
            <div className="panel-soft px-4 py-3 text-[12px] text-mist/60">{t('reading.selectHint')}</div>
          )}

          {handoffVisible && (
            <div className="mt-3 flex flex-wrap items-center gap-3 rounded-2xl border border-cyan-200/20 bg-cyan-300/[0.05] p-3.5">
              <span className="flex h-8 w-8 items-center justify-center rounded-lg border border-cyan-200/25 text-cyan-100">
                <ScanText size={14} />
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-[12px] font-medium text-star">{t('ask.handoffTitle')}</p>
                <p className="text-[11px] text-mist/65">{t('ask.handoffBody')}</p>
              </div>
              <span className="chip chip-violet !py-0.5 !text-[8.5px]">{t('ask.translationReused')}</span>
            </div>
          )}

          <section className="panel mt-3 flex min-h-[380px] flex-col overflow-hidden rounded-[26px] lg:min-h-[520px]">
            <div className="flex-1 space-y-5 overflow-y-auto px-4 py-5 sm:px-6" aria-live="polite">
              {messages.length === 0 && !thinking && (
                <div className="flex min-h-[210px] flex-col items-center justify-center px-2 text-center lg:min-h-[360px]">
                  <Sigil size={52} animated />
                  <h2 className="mt-4 font-display text-xl text-star">{t('ask.introTitle')}</h2>
                  <p className="mt-2 max-w-md text-[12.5px] leading-relaxed text-mist/70">
                    {t('ask.introBody')}
                  </p>
                  <div className="mt-4 flex flex-wrap justify-center gap-1.5">
                    {[
                      t('ask.suggestionWho'),
                      t('ask.suggestionTranslate'),
                      t('ask.suggestionExpression'),
                      t('ask.suggestionObject'),
                    ].map((suggestionText) => (
                      <button
                        key={suggestionText}
                        type="button"
                        className="chip !normal-case !tracking-normal transition-colors hover:border-cyan-200/40 hover:text-cyan-100"
                        onClick={() => suggestion(suggestionText)}
                      >
                        <Sparkles size={9} />
                        {suggestionText}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {messages.map((message) => (
                <AskMessageView
                  key={message.id}
                  message={message}
                  onSuggestion={suggestion}
                  onAttach={() => fileInputRef.current?.click()}
                  onRephrase={focusComposer}
                />
              ))}

              {thinking && (
                <div className="flex items-center gap-3 text-mist/60">
                  <span className="flex h-7 w-7 items-center justify-center rounded-full border border-cyan-200/20 bg-cyan-200/[0.06]">
                    <Sigil size={20} />
                  </span>
                  <span className="flex items-center gap-2 text-[11.5px]">
                    <Loader2 size={13} className="animate-spin text-cyan-200" />
                    {t('ask.thinking')}
                  </span>
                </div>
              )}
              <div ref={bottomRef} />
            </div>

            <div className="border-t border-line/60 bg-void/25 p-3 sm:p-4">
              {attached && (
                <div className="mb-2 flex items-center gap-2 rounded-xl border border-line/70 bg-white/[0.025] p-1.5">
                  {attachedUrl && (
                    <img
                      src={attachedUrl}
                      alt={t('ask.imageAttached')}
                      className="h-11 w-9 rounded-md border border-line/70 object-cover"
                    />
                  )}
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[10.5px] text-star/80">{t('ask.imageAttached')}</p>
                    <p className="truncate text-[9.5px] text-mist/45">
                      {lastSentImageRef.current === attached.imageId
                        ? t('ask.noImageFollowUp')
                        : t('ask.newImageHint')}
                    </p>
                  </div>
                  {translationSummary && (
                    <span className="chip chip-violet hidden !py-0.5 !text-[8px] sm:inline-flex">
                      {t('ask.translationReused')}
                    </span>
                  )}
                  <button
                    type="button"
                    className="icon-btn h-7 w-7"
                    onClick={() => {
                      setAttached(null)
                      setTranslationSummary(undefined)
                      setPageDigest(undefined)
                      lastSentImageRef.current = null
                    }}
                    aria-label={t('ask.removeImage')}
                  >
                    <X size={13} />
                  </button>
                </div>
              )}

              <div className="flex items-end gap-2">
                <button
                  type="button"
                  className="icon-btn mb-0.5 h-9 w-9 shrink-0"
                  onClick={() => fileInputRef.current?.click()}
                  aria-label={t('ask.attach')}
                  title={t('ask.attach')}
                >
                  {attached ? <ImagePlus size={16} /> : <Paperclip size={16} />}
                </button>
                <textarea
                  ref={textareaRef}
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
                  placeholder={messages.length > 0 ? t('ask.placeholderFollowUp') : t('ask.placeholder')}
                  className="field max-h-32 min-h-[42px] flex-1 resize-none !rounded-2xl !py-2.5 text-[13px]"
                  aria-label={t('ask.placeholder')}
                />
                <button
                  type="button"
                  className="btn btn-primary mb-0.5 h-9 w-9 shrink-0 !rounded-full !p-0"
                  onClick={() => void send()}
                  disabled={thinking || !input.trim()}
                  aria-label={t('ask.send')}
                >
                  {thinking ? <Loader2 size={15} className="animate-spin" /> : <ArrowUp size={16} />}
                </button>
              </div>
              <div className="mt-1.5 hidden items-center justify-between gap-2 px-1 lg:flex">
                <span className="text-[9.5px] text-mist/35">{t('ask.scrollHint')}</span>
                <span className="flex items-center gap-1 text-[9.5px] text-mist/35">
                  <ShieldCheck size={9} />
                  {t('ask.spoilerShieldHint')}
                </span>
              </div>
            </div>
          </section>

          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(event) => {
              void onAttachFile(event.target.files?.[0])
              event.target.value = ''
            }}
          />
        </div>

        <aside className="hidden space-y-3 xl:block">
          <div className="panel rounded-2xl p-4">
            <div className="flex items-center justify-between gap-2">
              <p className="eyebrow">{t('reading.title')}</p>
              <BookOpenText size={13} className="text-mist/40" />
            </div>
            <p className="mt-2 truncate font-display text-[15px] text-star">
              {session?.title ?? t('reading.noActive')}
            </p>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {position ? (
                <span className="chip chip-cyan !py-0.5 !text-[8px]">
                  {t('home.sessionPosition', { position })}
                </span>
              ) : (
                <span className="chip chip-amber !py-0.5 !text-[8px]">{t('home.sessionUnconfirmed')}</span>
              )}
              {session && <RevealLevelBadge level={session.revealLevel} short />}
            </div>
            <div className="mt-3 grid grid-cols-3 gap-1.5">
              <div className="panel-soft px-2 py-1.5">
                <p className="font-display text-sm text-star">{formatNumber(session?.pageCount ?? 0)}</p>
                <p className="text-[8px] uppercase tracking-[0.12em] text-dim">{t('stats.pages')}</p>
              </div>
              <div className="panel-soft px-2 py-1.5">
                <p className="font-display text-sm text-star">
                  {formatNumber(session?.charactersMet.length ?? 0)}
                </p>
                <p className="text-[8px] uppercase tracking-[0.12em] text-dim">{t('stats.names')}</p>
              </div>
              <div className="panel-soft px-2 py-1.5">
                <p className="font-display text-sm text-star">{formatNeurons(today.neurons)}</p>
                <p className="text-[8px] uppercase tracking-[0.12em] text-dim">
                  {t('stats.neuronsToday')}
                </p>
              </div>
            </div>
            <div className="mt-3 flex items-center gap-1.5">
              <Link to="/reading" className="btn btn-secondary btn-sm flex-1">
                {t('ask.openSession')}
              </Link>
              {session && (
                <Link to="/watcher/translate" className="icon-btn h-8 w-8" aria-label={t('quick.title')}>
                  <ScanText size={14} />
                </Link>
              )}
            </div>
          </div>

          <div className="panel rounded-2xl p-4">
            <p className="eyebrow eyebrow-cyan">{t('home.pledgeTitle')}</p>
            <p className="mt-2 text-[11px] leading-relaxed text-mist/60">{t('home.pledge')}</p>
          </div>

          <div className="panel rounded-2xl p-4">
            <p className="eyebrow">{t('usage.title')}</p>
            <p className="mt-2 text-[11px] leading-relaxed text-mist/55">
              {t('usage.askCost', { neurons: '40–60' })}
            </p>
            <Link
              to="/usage"
              className="mt-2 inline-flex items-center gap-1 text-[10.5px] text-cyan-200/70 hover:text-cyan-100"
            >
              {t('usage.savedLocally')} →
            </Link>
          </div>
        </aside>
      </div>

      <Modal
        open={newChatOpen}
        onClose={() => setNewChatOpen(false)}
        title={t('ask.newChat')}
        description={t('ask.clearChatConfirm')}
        size="sm"
        footer={
          <>
            <button type="button" className="btn btn-ghost" onClick={() => setNewChatOpen(false)}>
              {t('common.cancel')}
            </button>
            <button type="button" className="btn btn-danger" onClick={() => void newConversation()}>
              <Trash2 size={13} />
              {t('ask.clearChat')}
            </button>
          </>
        }
      >
        <p className="text-[12px] text-mist/60">{t('reading.privacyNote')}</p>
      </Modal>
    </div>
  )
}
