import { create } from 'zustand'

interface MixerSheetState {
  /** Full mixer sheet. */
  open: boolean
  /** Compact "what is playing" sheet opened from the bottom bar. */
  peek: boolean
  openMixer: () => void
  closeMixer: () => void
  openPeek: () => void
  closePeek: () => void
}

export const useMixerSheet = create<MixerSheetState>()((set) => ({
  open: false,
  peek: false,
  // The two sheets are alternatives: opening one closes the other.
  openMixer: () => set({ open: true, peek: false }),
  closeMixer: () => set({ open: false }),
  openPeek: () => set({ peek: true, open: false }),
  closePeek: () => set({ peek: false }),
}))