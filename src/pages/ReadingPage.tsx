import { useEffect, useState, type ReactNode } from 'react'
import {
  ArrowRight,
  BookOpenText,
  Check,
  Fingerprint,
  Layers,
  Lock,
  Plus,
  Save,
  Trash2,
  UserRound,
} from 'lucide-react'
import type { RevealLevel } from '@shared/types'
import { useI18n } from '@/i18n'
import { PageHeader } from '@/components/PageHeader'
import { Modal } from '@/components/Modal'
import { RevealLevelBadge } from '@/components/RevealLevelBadge'
import { clearChat } from '@/watcher/chatStorage'
import { useSessionStore, useActiveSession, sessionPositionLabel } from '@/store/sessions'
import { usePrefsStore } from '@/store/prefs'
import { formatDate } from '@/lib/format'
import { notify } from '@/store/toast'

const REVEAL_OPTIONS: Array<{
  value: RevealLevel
  labelKey: 'reading.revealPageOnly' | 'reading.revealConfirmed' | 'reading.revealExtended'
  descKey:
    | 'reading.revealPageOnlyDesc'
    | 'reading.revealConfirmedDesc'
    | 'reading.revealExtendedDesc'
  icon: typeof Lock
}> = [
  {
    value: 'page-only',
    labelKey: 'reading.revealPageOnly',
    descKey: 'reading.revealPageOnlyDesc',
    icon: Lock,
  },
  {
    value: 'confirmed-context',
    labelKey: 'reading.revealConfirmed',
    descKey: 'reading.revealConfirmedDesc',
    icon: Layers,
  },
  {
    value: 'extended',
    labelKey: 'reading.revealExtended',
    descKey: 'reading.revealExtendedDesc',
    icon: Fingerprint,
  },
]

interface PositionForm {
  series: string
  issue: string
  page: string
  throughNote: string
}

const EMPTY_POSITION: PositionForm = { series: '', issue: '', page: '', throughNote: '' }

export default function ReadingPage() {
  const { t, language } = useI18n()
  const session = useActiveSession()
  const sessions = useSessionStore((state) => state.sessions)
  const createSession = useSessionStore((state) => state.createSession)
  const setActive = useSessionStore((state) => state.setActive)
  const updateSession = useSessionStore((state) => state.updateSession)
  const confirmPosition = useSessionStore((state) => state.confirmPosition)
  const clearPosition = useSessionStore((state) => state.clearPosition)
  const deleteSession = useSessionStore((state) => state.deleteSession)
  const removeGlossaryEntry = useSessionStore((state) => state.removeGlossaryEntry)
  const removeCharacter = useSessionStore((state) => state.removeCharacter)
  const addFact = useSessionStore((state) => state.addFact)
  const removeFact = useSessionStore((state) => state.removeFact)
  const clearFacts = useSessionStore((state) => state.clearFacts)
  const defaultReveal = usePrefsStore((state) => state.defaultRevealLevel)

  const [createOpen, setCreateOpen] = useState(false)
  const [newTitle, setNewTitle] = useState('')
  const [newReveal, setNewReveal] = useState<RevealLevel>(defaultReveal)
  const [newPosition, setNewPosition] = useState<PositionForm>(EMPTY_POSITION)
  const [newConfirm, setNewConfirm] = useState(false)

  const [title, setTitle] = useState('')
  const [position, setPosition] = useState<PositionForm>(EMPTY_POSITION)
  const [confirmed, setConfirmed] = useState(false)

  const [factText, setFactText] = useState('')
  const [factBasis, setFactBasis] = useState<'observed' | 'identified'>('observed')
  const [factConfirmed, setFactConfirmed] = useState(false)

  const [pending, setPending] = useState<{
    title: string
    body: string
    label: string
    action: () => void
  } | null>(null)

  useEffect(() => {
    if (!session) {
      setTitle('')
      setPosition(EMPTY_POSITION)
      setConfirmed(false)
      return
    }
    setTitle(session.title)
    setPosition({
      series: session.confirmed.series ?? '',
      issue: session.confirmed.issue ?? '',
      page: session.confirmed.page ? String(session.confirmed.page) : '',
      throughNote: session.confirmed.throughNote ?? '',
    })
    setConfirmed(Boolean(session.confirmed.at))
  }, [session?.id])

  const saveTitle = () => {
    if (!session) return
    const clean = title.trim()
    if (!clean) {
      notify(t('reading.titleRequired'), 'error')
      return
    }
    if (clean !== session.title) {
      updateSession(session.id, { title: clean })
      notify(t('common.saved'), 'success')
    }
  }

  const savePosition = () => {
    if (!session) return
    if (!position.series.trim() && !position.issue.trim() && !position.page.trim() && !position.throughNote.trim()) {
      notify(t('reading.positionRequired'), 'error')
      return
    }
    if (!confirmed) {
      notify(t('reading.confirmHint'), 'error')
      return
    }
    const pageNumber = Number(position.page)
    confirmPosition(session.id, {
      series: position.series,
      issue: position.issue,
      page: Number.isFinite(pageNumber) && pageNumber > 0 ? pageNumber : undefined,
      throughNote: position.throughNote,
    })
    notify(t('common.saved'), 'success')
  }

  const submitCreate = () => {
    if (!newTitle.trim()) {
      notify(t('reading.titleRequired'), 'error')
      return
    }
    const pageNumber = Number(newPosition.page)
    const created = createSession({
      title: newTitle.trim(),
      revealLevel: newReveal,
      series: newPosition.series,
      issue: newPosition.issue,
      page: Number.isFinite(pageNumber) && pageNumber > 0 ? pageNumber : undefined,
      throughNote: newPosition.throughNote,
      confirm: newConfirm,
    })
    setActive(created.id)
    setCreateOpen(false)
    setNewTitle('')
    setNewPosition(EMPTY_POSITION)
    setNewConfirm(false)
    setNewReveal(defaultReveal)
  }

  const askDelete = () => {
    if (!session) return
    const target = session
    setPending({
      title: t('reading.deleteSession'),
      body: t('reading.deleteConfirm'),
      label: t('common.delete'),
      action: () => {
        void clearChat(target.id)
        deleteSession(target.id)
        setPending(null)
      },
    })
  }

  return (
    <div>
      <PageHeader
        eyebrow={t('brand.kicker')}
        title={t('reading.title')}
        description={t('reading.subtitle')}
        actions={
          <button type="button" className="btn btn-primary" onClick={() => setCreateOpen(true)}>
            <Plus size={14} />
            {t('reading.create')}
          </button>
        }
      />

      {sessions.length === 0 ? (
        <div className="panel rounded-[28px] px-6 py-16 text-center">
          <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl border border-violet-300/20 bg-violet-400/[0.07] text-violet-200">
            <BookOpenText size={24} />
          </span>
          <h2 className="mt-4 font-display text-xl text-star">{t('reading.noSessions')}</h2>
          <p className="mx-auto mt-2 max-w-md text-[12.5px] leading-relaxed text-mist/65">
            {t('reading.selectHint')}
          </p>
          <button type="button" className="btn btn-primary mt-5" onClick={() => setCreateOpen(true)}>
            <Plus size={14} />
            {t('reading.create')}
          </button>
        </div>
      ) : (
        <div className="grid gap-5 lg:grid-cols-[300px_1fr]">
          <aside className="h-fit lg:sticky lg:top-24">
            <div className="panel rounded-[24px] p-4">
              <div className="flex items-center justify-between">
                <p className="eyebrow">{t('reading.sessions')}</p>
                <button
                  type="button"
                  className="icon-btn h-7 w-7"
                  onClick={() => setCreateOpen(true)}
                  aria-label={t('reading.create')}
                >
                  <Plus size={14} />
                </button>
              </div>
              <div className="mt-3 space-y-1.5">
                {sessions.map((candidate) => {
                  const active = candidate.id === session?.id
                  const candidatePosition = sessionPositionLabel(candidate)
                  return (
                    <button
                      key={candidate.id}
                      type="button"
                      onClick={() => setActive(candidate.id)}
                      className={`w-full rounded-xl border p-3 text-left transition-colors ${
                        active
                          ? 'border-cyan-200/30 bg-cyan-200/[0.055]'
                          : 'border-line/60 bg-white/[0.018] hover:border-line'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <p className="min-w-0 flex-1 truncate text-[12.5px] font-medium text-star">
                          {candidate.title}
                        </p>
                        {active && <Check size={13} className="mt-0.5 shrink-0 text-cyan-200" />}
                      </div>
                      <p className="mt-1 line-clamp-2 text-[10px] leading-relaxed text-mist/50">
                        {candidatePosition ?? t('reading.positionNotConfirmed')}
                      </p>
                      <div className="mt-2 flex items-center justify-between gap-2 text-[9px] uppercase tracking-[0.12em] text-dim/70">
                        <span>{t('reading.pageCount', { count: candidate.pageCount })}</span>
                        <span>{formatDate(candidate.updatedAt, language)}</span>
                      </div>
                    </button>
                  )
                })}
              </div>
              <p className="mt-3 flex items-center gap-1.5 text-[9.5px] text-mist/40">
                <Lock size={9} />
                {t('reading.savedLocally')}
              </p>
            </div>
          </aside>

          {session ? (
            <div className="min-w-0 space-y-4">
              <section className="panel rounded-[26px] p-5 sm:p-6">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="chip chip-cyan !py-0.5 !text-[8.5px]">{t('reading.active')}</span>
                      <RevealLevelBadge level={session.revealLevel} />
                    </div>
                    <label className="mt-3 block">
                      <span className="eyebrow">{t('reading.sessionName')}</span>
                      <div className="mt-1.5 flex items-center gap-2">
                        <input
                          value={title}
                          onChange={(event) => setTitle(event.target.value)}
                          onBlur={saveTitle}
                          onKeyDown={(event) => {
                            if (event.key === 'Enter') {
                              event.preventDefault()
                              saveTitle()
                            }
                          }}
                          className="field font-display !text-[17px]"
                          aria-label={t('reading.sessionName')}
                        />
                        <button
                          type="button"
                          className="icon-btn h-10 w-10 shrink-0"
                          onClick={saveTitle}
                          aria-label={t('common.save')}
                        >
                          <Save size={15} />
                        </button>
                      </div>
                    </label>
                  </div>
                  <button type="button" className="btn btn-ghost btn-sm text-rose-200/70" onClick={askDelete}>
                    <Trash2 size={12} />
                    {t('common.delete')}
                  </button>
                </div>

                <div className="mt-5 grid grid-cols-2 gap-2 sm:grid-cols-4">
                  <Stat label={t('stats.pages')} value={session.pageCount} />
                  <Stat label={t('stats.names')} value={session.charactersMet.length} />
                  <Stat label={t('quick.glossary')} value={session.glossary.length} />
                  <Stat label={t('reading.facts')} value={session.facts.length} />
                </div>
              </section>

              <section className="panel rounded-[26px] p-5 sm:p-6">
                <p className="eyebrow eyebrow-cyan">{t('reading.positionLabel')}</p>
                <p className="mt-1 text-[11.5px] text-mist/55">{t('reading.confirmHint')}</p>

                <div className="mt-4 grid gap-3 sm:grid-cols-2">
                  <Field label={t('reading.series')}>
                    <input
                      value={position.series}
                      onChange={(event) => setPosition({ ...position, series: event.target.value })}
                      placeholder={t('reading.seriesPlaceholder')}
                      className="field"
                    />
                  </Field>
                  <div className="grid grid-cols-2 gap-3">
                    <Field label={t('reading.issue')}>
                      <input
                        value={position.issue}
                        onChange={(event) => setPosition({ ...position, issue: event.target.value })}
                        placeholder={t('reading.issuePlaceholder')}
                        className="field"
                      />
                    </Field>
                    <Field label={t('reading.page')}>
                      <input
                        type="number"
                        min={1}
                        value={position.page}
                        onChange={(event) => setPosition({ ...position, page: event.target.value })}
                        placeholder={t('reading.pagePlaceholder')}
                        className="field"
                      />
                    </Field>
                  </div>
                  <div className="sm:col-span-2">
                    <Field label={t('reading.throughNote')}>
                      <input
                        value={position.throughNote}
                        onChange={(event) =>
                          setPosition({ ...position, throughNote: event.target.value })
                        }
                        placeholder={t('reading.throughNotePlaceholder')}
                        className="field"
                      />
                    </Field>
                  </div>
                </div>

                <label className="mt-4 flex items-start gap-2.5 rounded-xl border border-amber-200/15 bg-amber-200/[0.035] p-3">
                  <input
                    type="checkbox"
                    checked={confirmed}
                    onChange={(event) => setConfirmed(event.target.checked)}
                    className="mt-0.5 h-4 w-4 shrink-0 accent-cyan-400"
                  />
                  <span className="text-[11px] leading-relaxed text-amber-100/75">
                    {t('reading.confirmCheckbox')}
                    <span className="mt-1 block text-[10px] text-amber-100/45">
                      {t('reading.progressWarning')}
                    </span>
                  </span>
                </label>

                <div className="mt-3 flex flex-wrap items-center gap-2">
                  <button type="button" className="btn btn-primary btn-sm" onClick={savePosition}>
                    <Save size={12} />
                    {t('reading.confirmUpdate')}
                  </button>
                  {session.confirmed.at && (
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm"
                      onClick={() => {
                        clearPosition(session.id)
                        setConfirmed(false)
                        setPosition(EMPTY_POSITION)
                        notify(t('reading.positionNotConfirmed'))
                      }}
                    >
                      {t('common.clear')}
                    </button>
                  )}
                  <span className="ml-auto text-[10px] text-mist/45">
                    {session.confirmed.at
                      ? t('reading.positionConfirmed', {
                          position: sessionPositionLabel(session) ?? '',
                        })
                      : t('reading.positionNotConfirmed')}
                  </span>
                </div>
              </section>

              <section className="panel rounded-[26px] p-5 sm:p-6">
                <p className="eyebrow eyebrow-cyan">{t('reading.revealLevel')}</p>
                <p className="mt-1 text-[11.5px] text-mist/55">{t('settings.revealWarning')}</p>
                <div className="mt-3 grid gap-2 sm:grid-cols-3" role="radiogroup" aria-label={t('reading.revealLevel')}>
                  {REVEAL_OPTIONS.map((option) => {
                    const Icon = option.icon
                    const active = session.revealLevel === option.value
                    return (
                      <button
                        key={option.value}
                        type="button"
                        role="radio"
                        aria-checked={active}
                        onClick={() => updateSession(session.id, { revealLevel: option.value })}
                        className={`rounded-2xl border p-3 text-left transition-colors ${
                          active
                            ? 'border-cyan-200/35 bg-cyan-200/[0.06]'
                            : 'border-line/70 bg-white/[0.018] hover:border-line'
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <Icon size={15} className={active ? 'text-cyan-200' : 'text-mist/50'} />
                          {active && <Check size={12} className="text-cyan-200" />}
                        </div>
                        <p className="mt-2 text-[12px] font-medium text-star">{t(option.labelKey)}</p>
                        <p className="mt-1 text-[10px] leading-relaxed text-mist/55">
                          {t(option.descKey)}
                        </p>
                      </button>
                    )
                  })}
                </div>
              </section>

              <div className="grid gap-4 xl:grid-cols-2">
                <section className="panel rounded-[26px] p-5">
                  <div className="flex items-center justify-between">
                    <p className="eyebrow">{t('reading.characters')}</p>
                    <span className="chip !py-0.5 !text-[8px]">{session.charactersMet.length}</span>
                  </div>
                  <p className="mt-1 text-[10.5px] text-mist/50">{t('reading.charactersHint')}</p>
                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {session.charactersMet.length === 0 && (
                      <p className="text-[11.5px] text-mist/45">{t('reading.noCharacters')}</p>
                    )}
                    {session.charactersMet.map((name) => (
                      <span
                        key={name}
                        className="inline-flex items-center gap-1.5 rounded-full border border-cyan-200/20 bg-cyan-200/[0.06] px-2.5 py-1 text-[10.5px] text-cyan-100"
                      >
                        <UserRound size={9} />
                        {name}
                        <button
                          type="button"
                          onClick={() => removeCharacter(session.id, name)}
                          className="text-cyan-100/45 hover:text-rose-200"
                          aria-label={`${t('common.remove')} ${name}`}
                        >
                          <Trash2 size={9} />
                        </button>
                      </span>
                    ))}
                  </div>

                  <div className="mt-5 flex items-center justify-between">
                    <p className="eyebrow">{t('reading.glossary')}</p>
                    <span className="chip !py-0.5 !text-[8px]">{session.glossary.length}</span>
                  </div>
                  <p className="mt-1 text-[10.5px] text-mist/50">{t('reading.glossaryHint')}</p>
                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {session.glossary.length === 0 && (
                      <p className="text-[11.5px] text-mist/45">{t('reading.noGlossary')}</p>
                    )}
                    {session.glossary.slice(0, 30).map((entry) => (
                      <span
                        key={`${entry.source}-${entry.target}`}
                        className="inline-flex items-center gap-1 rounded-full border border-violet-300/20 bg-violet-300/[0.07] px-2.5 py-1 text-[10.5px] text-violet-100/90"
                      >
                        <span className="text-mist/60">{entry.source}</span>
                        <span className="text-violet-200/50">→</span>
                        <span>{entry.target}</span>
                        <button
                          type="button"
                          onClick={() => removeGlossaryEntry(session.id, entry.source)}
                          className="ml-0.5 text-violet-100/40 hover:text-rose-200"
                          aria-label={`${t('common.remove')} ${entry.source}`}
                        >
                          ×
                        </button>
                      </span>
                    ))}
                  </div>
                </section>

                <section className="panel rounded-[26px] p-5">
                  <div className="flex items-center justify-between">
                    <p className="eyebrow">{t('reading.facts')}</p>
                    {session.facts.length > 0 && (
                      <button
                        type="button"
                        className="btn btn-ghost btn-sm"
                        onClick={() =>
                          setPending({
                            title: t('reading.clearFacts'),
                            body: t('reading.privacyNote'),
                            label: t('common.clear'),
                            action: () => {
                              clearFacts(session.id)
                              setPending(null)
                            },
                          })
                        }
                      >
                        {t('reading.clearFacts')}
                      </button>
                    )}
                  </div>
                  <p className="mt-1 text-[10.5px] text-mist/50">{t('reading.factsHint')}</p>

                  <div className="mt-3 space-y-1.5">
                    {session.facts.length === 0 && (
                      <p className="text-[11.5px] text-mist/45">{t('reading.noFacts')}</p>
                    )}
                    {session.facts.map((fact) => (
                      <div
                        key={fact.id}
                        className="flex items-start gap-2 rounded-xl border border-line/60 bg-white/[0.018] px-2.5 py-2"
                      >
                        <div className="min-w-0 flex-1">
                          <p className="text-[11.5px] leading-relaxed text-star/85">{fact.text}</p>
                          <span className="mt-1 inline-flex text-[8.5px] uppercase tracking-[0.14em] text-cyan-200/60">
                            {fact.basis === 'observed' ? t('ask.basisObserved') : t('ask.basisIdentified')}
                          </span>
                        </div>
                        <button
                          type="button"
                          className="icon-btn h-6 w-6 shrink-0"
                          onClick={() => removeFact(session.id, fact.id)}
                          aria-label={t('common.remove')}
                        >
                          <Trash2 size={11} />
                        </button>
                      </div>
                    ))}
                  </div>

                  <div className="mt-4 space-y-2">
                    <textarea
                      value={factText}
                      onChange={(event) => setFactText(event.target.value)}
                      placeholder={t('reading.factPlaceholder')}
                      rows={2}
                      maxLength={300}
                      className="field resize-none text-[12px]"
                    />
                    <div className="flex flex-wrap items-center gap-2">
                      <select
                        value={factBasis}
                        onChange={(event) =>
                          setFactBasis(event.target.value as 'observed' | 'identified')
                        }
                        className="field field-select !w-auto !py-1.5 !text-[11px]"
                        aria-label={t('ask.basis')}
                      >
                        <option value="observed">{t('ask.basisObserved')}</option>
                        <option value="identified">{t('ask.basisIdentified')}</option>
                      </select>
                      <label className="flex items-center gap-1.5 text-[10px] text-mist/60">
                        <input
                          type="checkbox"
                          checked={factConfirmed}
                          onChange={(event) => setFactConfirmed(event.target.checked)}
                          className="h-3.5 w-3.5 accent-cyan-400"
                        />
                        {t('reading.confirmFact')}
                      </label>
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm ml-auto"
                        disabled={!factText.trim() || !factConfirmed}
                        onClick={() => {
                          addFact(session.id, factText, factBasis)
                          setFactText('')
                          setFactConfirmed(false)
                          notify(t('common.saved'), 'success')
                        }}
                      >
                        <Plus size={11} />
                        {t('reading.addFact')}
                      </button>
                    </div>
                  </div>
                </section>
              </div>

              <p className="px-1 text-[10.5px] leading-relaxed text-mist/40">{t('reading.privacyNote')}</p>
            </div>
          ) : (
            <div className="panel rounded-[26px] p-8 text-center">
              <p className="text-[12.5px] text-mist/65">{t('reading.selectHint')}</p>
              <button type="button" className="btn btn-primary btn-sm mt-3" onClick={() => setCreateOpen(true)}>
                <Plus size={12} />
                {t('reading.create')}
              </button>
            </div>
          )}
        </div>
      )}

      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title={t('reading.create')}
        description={t('reading.confirmHint')}
        footer={
          <>
            <button type="button" className="btn btn-ghost" onClick={() => setCreateOpen(false)}>
              {t('common.cancel')}
            </button>
            <button type="button" className="btn btn-primary" onClick={submitCreate}>
              {t('reading.create')}
              <ArrowRight size={13} />
            </button>
          </>
        }
      >
        <div className="space-y-3">
          <Field label={t('reading.sessionName')}>
            <input
              value={newTitle}
              onChange={(event) => setNewTitle(event.target.value)}
              placeholder={t('reading.sessionNamePlaceholder')}
              className="field"
              autoFocus
            />
          </Field>
          <div className="grid gap-3 sm:grid-cols-3">
            <Field label={t('reading.series')}>
              <input
                value={newPosition.series}
                onChange={(event) => setNewPosition({ ...newPosition, series: event.target.value })}
                placeholder={t('reading.seriesPlaceholder')}
                className="field"
              />
            </Field>
            <Field label={t('reading.issue')}>
              <input
                value={newPosition.issue}
                onChange={(event) => setNewPosition({ ...newPosition, issue: event.target.value })}
                placeholder={t('reading.issuePlaceholder')}
                className="field"
              />
            </Field>
            <Field label={t('reading.page')}>
              <input
                type="number"
                min={1}
                value={newPosition.page}
                onChange={(event) => setNewPosition({ ...newPosition, page: event.target.value })}
                placeholder={t('reading.pagePlaceholder')}
                className="field"
              />
            </Field>
          </div>
          <Field label={t('reading.throughNote')}>
            <input
              value={newPosition.throughNote}
              onChange={(event) => setNewPosition({ ...newPosition, throughNote: event.target.value })}
              placeholder={t('reading.throughNotePlaceholder')}
              className="field"
            />
          </Field>
          <Field label={t('reading.revealLevel')}>
            <select
              value={newReveal}
              onChange={(event) => setNewReveal(event.target.value as RevealLevel)}
              className="field field-select"
            >
              {REVEAL_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {t(option.labelKey)}
                </option>
              ))}
            </select>
          </Field>
          <label className="flex items-start gap-2 rounded-xl border border-line/70 bg-white/[0.02] p-3 text-[11px] leading-relaxed text-mist/70">
            <input
              type="checkbox"
              checked={newConfirm}
              onChange={(event) => setNewConfirm(event.target.checked)}
              className="mt-0.5 h-4 w-4 accent-cyan-400"
            />
            {t('reading.confirmCheckbox')}
          </label>
        </div>
      </Modal>

      <Modal
        open={Boolean(pending)}
        onClose={() => setPending(null)}
        title={pending?.title ?? ''}
        description={pending?.body}
        size="sm"
        footer={
          <>
            <button type="button" className="btn btn-ghost" onClick={() => setPending(null)}>
              {t('common.cancel')}
            </button>
            <button type="button" className="btn btn-danger" onClick={() => pending?.action()}>
              {pending?.label}
            </button>
          </>
        }
      >
        <p className="text-[12px] text-mist/60">{t('reading.savedLocally')}</p>
      </Modal>
    </div>
  )
}

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <div className="panel-soft px-3 py-2.5">
      <p className="font-display text-lg text-star">{value}</p>
      <p className="text-[8.5px] uppercase tracking-[0.14em] text-dim">{label}</p>
    </div>
  )
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-[10px] font-medium uppercase tracking-[0.14em] text-mist/55">
        {label}
      </span>
      {children}
    </label>
  )
}
