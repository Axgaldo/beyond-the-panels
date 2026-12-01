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
import { en, type MessageKey, type Messages } from './messages/en'
import { es } from './messages/es'

const STORAGE_KEY = 'btp.language'
const DICTIONARIES: Record<UiLanguage, Messages> = { en, es }

function readInitialLanguage(): UiLanguage {
  try {
    const saved = localStorage.getItem(STORAGE_KEY)
    if (saved && UI_LANGUAGES.includes(saved as UiLanguage)) return saved as UiLanguage
  } catch {
    // localStorage can be blocked; English remains a safe default.
  }
  return 'en'
}

export type TranslateParams = Record<string, string | number>

export interface I18nValue {
  language: UiLanguage
  setLanguage: (language: UiLanguage) => void
  t: (key: MessageKey, params?: TranslateParams) => string
  formatNumber: (value: number, options?: Intl.NumberFormatOptions) => string
}

const I18nContext = createContext<I18nValue | null>(null)

export function I18nProvider({ children }: { children: ReactNode }) {
  const [language, setLanguageState] = useState<UiLanguage>(readInitialLanguage)

  useEffect(() => {
    document.documentElement.lang = language
    try {
      localStorage.setItem(STORAGE_KEY, language)
    } catch {
      // Non-fatal: the session still uses the selected language.
    }
  }, [language])

  const setLanguage = useCallback((next: UiLanguage) => {
    if (UI_LANGUAGES.includes(next)) setLanguageState(next)
  }, [])

  const t = useCallback(
    (key: MessageKey, params?: TranslateParams) => {
      const template = DICTIONARIES[language][key] ?? en[key] ?? key
      if (!params) return template
      return template.replace(/\{(\w+)\}/g, (match, name: string) =>
        Object.prototype.hasOwnProperty.call(params, name) ? String(params[name]) : match,
      )
    },
    [language],
  )

  const formatNumber = useCallback(
    (value: number, options?: Intl.NumberFormatOptions) =>
      new Intl.NumberFormat(language === 'es' ? 'es-ES' : 'en-US', options).format(value),
    [language],
  )

  const value = useMemo(
    () => ({ language, setLanguage, t, formatNumber }),
    [language, setLanguage, t, formatNumber],
  )

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>
}

export function useI18n(): I18nValue {
  const value = useContext(I18nContext)
  if (!value) throw new Error('useI18n must be used inside I18nProvider')
  return value
}

export type { MessageKey }
