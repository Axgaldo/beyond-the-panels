import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type { RevealLevel, TranslationLanguage } from '@shared/types'

interface PrefsState {
  reduceMotion: boolean
  defaultRevealLevel: RevealLevel
  defaultTargetLanguage: TranslationLanguage
  backendUrl: string
  onboardingSeen: boolean
  setReduceMotion: (value: boolean) => void
  setDefaultRevealLevel: (value: RevealLevel) => void
  setDefaultTargetLanguage: (value: TranslationLanguage) => void
  setBackendUrl: (value: string) => void
  markOnboardingSeen: () => void
}

function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || !window.matchMedia) return false
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

export const usePrefsStore = create<PrefsState>()(
  persist(
    (set) => ({
      reduceMotion: prefersReducedMotion(),
      defaultRevealLevel: 'extended',
      defaultTargetLanguage: 'es',
      backendUrl: '',
      onboardingSeen: false,
      setReduceMotion: (reduceMotion) => set({ reduceMotion }),
      setDefaultRevealLevel: (defaultRevealLevel) => set({ defaultRevealLevel }),
      setDefaultTargetLanguage: (defaultTargetLanguage) => set({ defaultTargetLanguage }),
      setBackendUrl: (backendUrl) => set({ backendUrl: backendUrl.trim().replace(/\/+$/, '') }),
      markOnboardingSeen: () => set({ onboardingSeen: true }),
    }),
    {
      name: 'btp.prefs',
      version: 2,
      // Contexto (extended) is the default from v0.2: the Watcher answers
      // general questions and uses background knowledge, still refusing future
      // plot events. Existing installs move once; the setting remains editable.
      migrate: (persisted, version) => {
        const state = (persisted ?? {}) as Partial<PrefsState>
        if (version < 2) state.defaultRevealLevel = 'extended'
        return state as PrefsState
      },
      partialize: (state) => ({
        reduceMotion: state.reduceMotion,
        defaultRevealLevel: state.defaultRevealLevel,
        defaultTargetLanguage: state.defaultTargetLanguage,
        backendUrl: state.backendUrl,
        onboardingSeen: state.onboardingSeen,
      }),
    },
  ),
)
