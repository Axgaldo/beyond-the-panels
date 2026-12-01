import { create } from 'zustand'
import { createJSONStorage, persist } from 'zustand/middleware'
import type { TranslationResult } from '@shared/types'

export interface QuickTranslateHandoff {
  sessionId: string
  imageId: string
  translation: TranslationResult
  createdAt: number
}

interface HandoffState {
  handoff: QuickTranslateHandoff | null
  setHandoff: (handoff: Omit<QuickTranslateHandoff, 'createdAt'>) => void
  clearHandoff: () => void
}

/**
 * In-memory bridge between Quick Translate and Ask The Watcher. Stored in
 * sessionStorage so a refresh or a route change does not lose the page, while
 * the image itself stays in IndexedDB.
 */
export const useHandoffStore = create<HandoffState>()(
  persist(
    (set) => ({
      handoff: null,
      setHandoff: (handoff) => set({ handoff: { ...handoff, createdAt: Date.now() } }),
      clearHandoff: () => set({ handoff: null }),
    }),
    {
      name: 'btp.handoff',
      storage: createJSONStorage(() => sessionStorage),
      partialize: (state) => ({ handoff: state.handoff }),
    },
  ),
)
