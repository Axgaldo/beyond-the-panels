import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { MODEL_PRICING, utcDayKey } from '@shared/pricing'
import type { StoredUsage, UsageEstimate } from '@shared/types'

interface UsageState {
  days: Record<string, StoredUsage>
  lastUsage: UsageEstimate | null
  record: (usage: UsageEstimate) => void
  resetToday: () => void
  resetAll: () => void
}

function emptyDay(day: string): StoredUsage {
  return { day, neurons: 0, requests: 0, promptTokens: 0, completionTokens: 0 }
}

export const useUsageStore = create<UsageState>()(
  persist(
    (set) => ({
      days: {},
      lastUsage: null,

      record(usage) {
        const day = utcDayKey()
        set((state) => {
          const current = state.days[day] ?? emptyDay(day)
          const next: StoredUsage = {
            day,
            neurons: Math.round((current.neurons + usage.neurons) * 100) / 100,
            requests: current.requests + 1,
            promptTokens: current.promptTokens + usage.promptTokens,
            completionTokens: current.completionTokens + usage.completionTokens,
          }
          const entries = Object.entries({ ...state.days, [day]: next })
            .sort(([a], [b]) => b.localeCompare(a))
            .slice(0, 14)
          return { days: Object.fromEntries(entries), lastUsage: usage }
        })
      },

      resetToday() {
        const day = utcDayKey()
        set((state) => ({ days: { ...state.days, [day]: emptyDay(day) } }))
      },

      resetAll() {
        set({ days: {}, lastUsage: null })
      },
    }),
    {
      name: 'btp.usage',
      version: 1,
      partialize: (state) => ({ days: state.days, lastUsage: state.lastUsage }),
    },
  ),
)

const EMPTY_TODAY: StoredUsage = emptyDay(utcDayKey())

export function useTodayUsage(): StoredUsage {
  return useUsageStore((state) => state.days[utcDayKey()] ?? EMPTY_TODAY)
}

export function usageRatio(usage: StoredUsage): number {
  return Math.min(1, usage.neurons / MODEL_PRICING.freeNeuronsPerDay)
}

export function usageLevel(usage: StoredUsage): 'low' | 'medium' | 'high' | 'exhausted' {
  const ratio = usageRatio(usage)
  if (ratio >= 1) return 'exhausted'
  if (ratio >= 0.75) return 'high'
  if (ratio >= 0.4) return 'medium'
  return 'low'
}

export { MODEL_PRICING }
