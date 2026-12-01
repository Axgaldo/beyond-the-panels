import { create } from 'zustand'

export type ToastTone = 'info' | 'success' | 'error'

export interface ToastItem {
  id: string
  message: string
  tone: ToastTone
}

interface ToastState {
  toasts: ToastItem[]
  push: (message: string, tone?: ToastTone) => string
  dismiss: (id: string) => void
}

const timers = new Map<string, number>()

export const useToastStore = create<ToastState>()((set, get) => ({
  toasts: [],
  push(message, tone = 'info') {
    const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`
    set((state) => ({ toasts: [...state.toasts.slice(-3), { id, message, tone }] }))
    const timer = window.setTimeout(() => get().dismiss(id), 4200)
    timers.set(id, timer)
    return id
  },
  dismiss(id) {
    const timer = timers.get(id)
    if (timer) window.clearTimeout(timer)
    timers.delete(id)
    set((state) => ({ toasts: state.toasts.filter((toast) => toast.id !== id) }))
  },
}))

export function notify(message: string, tone: ToastTone = 'info'): void {
  useToastStore.getState().push(message, tone)
}
