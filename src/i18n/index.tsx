import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react'
import { UI_LANGUAGES, type UiLanguage } from '@shared/types'
import { es, type MessageKey, type Messages } from './messages/es'

const STORAGE_KEY = 'btp.language'
const DICTIONARIES: Record<UiLanguage, Messages> = { es }

function readInitialLanguage(): UiLanguage {
  try {
    const saved = localStorage.getItem(STORAGE_KEY)
    if (saved && UI_LANGUAGES.includes(saved as UiLanguage)) return saved as UiLanguage
  } catch {
    // localStorage can be blocked; Spanish remains the default.
  }
  return 'es'
}

export type TranslateParams = Record<string, string | number>

export interface I18nValue {
  language: UiLanguage
  t: (key: MessageKey, params?: TranslateParams) => string
  formatNumber: (value: number, options?: Intl.NumberFormatOptions) => string
}

const I18nContext = createContext<I18nValue | null>(null)

export function I18nProvider({ children }: { children: ReactNode }) {
  // The app is Spanish-only: the language never changes after mount. The
  // effect below still normalises stale localStorage values ('en') to 'es'.
  const [language] = useState<UiLanguage>(readInitialLanguage)

  useEffect(() => {
    document.documentElement.lang = language
    try {
      localStorage.setItem(STORAGE_KEY, language)
    } catch {
      // Non-fatal: the session still uses the selected language.
    }
  }, [language])

  const t = useCallback(
    (key: MessageKey, params?: TranslateParams) => {
      const template = DICTIONARIES[language][key] ?? key
      if (!params) return template
      return template.replace(/\{(\w+)\}/g, (match, name: string) =>
        Object.prototype.hasOwnProperty.call(params, name) ? String(params[name]) : match,
      )
    },
    [language],
  )

  const formatNumber = useCallback(
    (value: number, options?: Intl.NumberFormatOptions) =>
      new Intl.NumberFormat('es-ES', options).format(value),
    [language],
  )

  const value = useMemo(
    () => ({ language, t, formatNumber }),
    [language, t, formatNumber],
  )

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>
}

export function useI18n(): I18nValue {
  const value = useContext(I18nContext)
  if (!value) throw new Error('useI18n must be used inside I18nProvider')
  return value
}

export type { MessageKey }
