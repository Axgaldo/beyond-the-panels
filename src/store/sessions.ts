import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import {
  mergeCharacters,
  mergeGlossary,
  sanitizeSession,
} from '@shared/policy'
import {
  APP_LIMITS,
  type EstablishedFact,
  type GlossaryEntry,
  type ReadingSession,
  type RevealLevel,
  type TranslationResult,
} from '@shared/types'

function newId(): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) return crypto.randomUUID()
  return `session-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
}

function makeSession(input: {
  title: string
  revealLevel: RevealLevel
  series?: string
  issue?: string
  page?: number
  throughNote?: string
  confirm?: boolean
}): ReadingSession {
  const now = Date.now()
  return {
    id: newId(),
    title: input.title.trim() || 'Reading session',
    createdAt: now,
    updatedAt: now,
    confirmed: {
      series: input.series?.trim() || undefined,
      issue: input.issue?.trim() || undefined,
      page: input.page,
      throughNote: input.throughNote?.trim() || undefined,
      at:
        input.confirm && (input.series || input.issue || input.page || input.throughNote)
          ? now
          : undefined,
    },
    revealLevel: input.revealLevel,
    charactersMet: [],
    glossary: [],
    facts: [],
    pageCount: 0,
  }
}

interface SessionState {
  sessions: ReadingSession[]
  activeSessionId: string | null
  createSession: (input: {
    title: string
    revealLevel: RevealLevel
    series?: string
    issue?: string
    page?: number
    throughNote?: string
    confirm?: boolean
  }) => ReadingSession
  ensureSession: (revealLevel: RevealLevel, title: string) => ReadingSession
  setActive: (id: string) => void
  updateSession: (id: string, patch: Partial<Pick<ReadingSession, 'title' | 'revealLevel'>>) => void
  confirmPosition: (
    id: string,
    input: { series?: string; issue?: string; page?: number; throughNote?: string },
  ) => void
  clearPosition: (id: string) => void
  deleteSession: (id: string) => void
  mergeTranslation: (id: string, result: TranslationResult, pageCounted?: boolean) => void
  removeGlossaryEntry: (id: string, source: string) => void
  removeCharacter: (id: string, name: string) => void
  addFact: (id: string, text: string, basis: EstablishedFact['basis']) => void
  removeFact: (id: string, factId: string) => void
  clearFacts: (id: string) => void
}

function touch(session: ReadingSession): ReadingSession {
  return { ...session, updatedAt: Date.now() }
}

export const useSessionStore = create<SessionState>()(
  persist(
    (set, get) => ({
      sessions: [],
      activeSessionId: null,

      createSession(input) {
        const session = makeSession(input)
        set((state) => ({
          sessions: [session, ...state.sessions],
          activeSessionId: session.id,
        }))
        return session
      },

      ensureSession(revealLevel, title) {
        const { sessions, activeSessionId } = get()
        const active = sessions.find((session) => session.id === activeSessionId)
        if (active) return active
        return get().createSession({ title, revealLevel })
      },

      setActive(id) {
        if (get().sessions.some((session) => session.id === id)) {
          set({ activeSessionId: id })
        }
      },

      updateSession(id, patch) {
        set((state) => ({
          sessions: state.sessions.map((session) =>
            session.id === id ? touch({ ...session, ...patch }) : session,
          ),
        }))
      },

      confirmPosition(id, input) {
        const now = Date.now()
        set((state) => ({
          sessions: state.sessions.map((session) => {
            if (session.id !== id) return session
            const next: ReadingSession = {
              ...session,
              confirmed: {
                series: input.series?.trim() || undefined,
                issue: input.issue?.trim() || undefined,
                page:
                  typeof input.page === 'number' && Number.isFinite(input.page) ? input.page : undefined,
                throughNote: input.throughNote?.trim() || undefined,
                at: now,
              },
            }
            return touch(next)
          }),
        }))
      },

      clearPosition(id) {
        set((state) => ({
          sessions: state.sessions.map((session) =>
            session.id === id
              ? touch({ ...session, confirmed: {} })
              : session,
          ),
        }))
      },

      deleteSession(id) {
        set((state) => {
          const sessions = state.sessions.filter((session) => session.id !== id)
          return {
            sessions,
            activeSessionId:
              state.activeSessionId === id ? (sessions[0]?.id ?? null) : state.activeSessionId,
          }
        })
      },

      mergeTranslation(id, result, pageCounted = true) {
        set((state) => ({
          sessions: state.sessions.map((session) => {
            if (session.id !== id) return session
            return touch({
              ...session,
              glossary: mergeGlossary(session.glossary, result.terminology),
              charactersMet: mergeCharacters(session.charactersMet, result.characters),
              pageCount: session.pageCount + (pageCounted ? 1 : 0),
            })
          }),
        }))
      },

      removeGlossaryEntry(id, source) {
        set((state) => ({
          sessions: state.sessions.map((session) =>
            session.id === id
              ? touch({
                  ...session,
                  glossary: session.glossary.filter(
                    (entry) => entry.source.toLowerCase() !== source.toLowerCase(),
                  ),
                })
              : session,
          ),
        }))
      },

      removeCharacter(id, name) {
        set((state) => ({
          sessions: state.sessions.map((session) =>
            session.id === id
              ? touch({
                  ...session,
                  charactersMet: session.charactersMet.filter(
                    (character) => character.toLowerCase() !== name.toLowerCase(),
                  ),
                })
              : session,
          ),
        }))
      },

      addFact(id, text, basis) {
        const clean = text.trim().slice(0, 300)
        if (!clean) return
        const fact: EstablishedFact = {
          id: `fact-${Date.now().toString(36)}`,
          text: clean,
          basis,
          confirmedByUser: true,
          createdAt: Date.now(),
        }
        set((state) => ({
          sessions: state.sessions.map((session) => {
            if (session.id !== id) return session
            if (session.facts.length >= APP_LIMITS.maxFacts) return session
            return touch({ ...session, facts: [...session.facts, fact] })
          }),
        }))
      },

      removeFact(id, factId) {
        set((state) => ({
          sessions: state.sessions.map((session) =>
            session.id === id
              ? touch({ ...session, facts: session.facts.filter((fact) => fact.id !== factId) })
              : session,
          ),
        }))
      },

      clearFacts(id) {
        set((state) => ({
          sessions: state.sessions.map((session) =>
            session.id === id ? touch({ ...session, facts: [] }) : session,
          ),
        }))
      },
    }),
    {
      name: 'btp.sessions',
      version: 1,
      partialize: (state) => ({
        sessions: state.sessions,
        activeSessionId: state.activeSessionId,
      }),
      onRehydrateStorage: () => (state) => {
        if (!state) return
        state.sessions = state.sessions.map((session) => sanitizeSession(session))
      },
    },
  ),
)

export function useActiveSession(): ReadingSession | null {
  return useSessionStore((state) =>
    state.sessions.find((session) => session.id === state.activeSessionId) ?? null,
  )
}

export function sessionPositionLabel(session: ReadingSession | null): string | null {
  if (!session?.confirmed.at) return null
  const parts = [
    session.confirmed.series,
    session.confirmed.issue ? `#${session.confirmed.issue}` : null,
    session.confirmed.page ? `p. ${session.confirmed.page}` : null,
    session.confirmed.throughNote,
  ].filter(Boolean)
  return parts.length ? parts.join(' · ') : null
}

export function sessionGlossaryHash(session: ReadingSession | null): string {
  if (!session) return 'none'
  return [
    ...session.glossary.map(
      (entry: GlossaryEntry) =>
        `${entry.source.toLowerCase()}::${entry.target.toLowerCase()}`,
    ),
    ...session.charactersMet.map((name) => `char::${name.toLowerCase()}`),
  ]
    .sort()
    .join('|')
}
