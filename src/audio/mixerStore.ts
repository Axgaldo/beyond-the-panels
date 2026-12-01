import { create } from 'zustand'

interface MixerSheetState {
  open: boolean
  openMixer: () => void
  closeMixer: () => void
}

export const useMixerSheet = create<MixerSheetState>()((set) => ({
  open: false,
  openMixer: () => set({ open: true }),
  closeMixer: () => set({ open: false }),
}))
