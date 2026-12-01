import { useI18n } from '@/i18n'

export function LanguageToggle() {
  const { language, setLanguage, t } = useI18n()

  return (
    <div
      className="flex items-center gap-0.5 rounded-full border border-line p-0.5"
      role="group"
      aria-label={t('settings.language')}
    >
      {(['en', 'es'] as const).map((code) => (
        <button
          key={code}
          type="button"
          onClick={() => setLanguage(code)}
          className={`rounded-full px-2 py-1 text-[10px] font-semibold tracking-[0.12em] transition-colors ${
            language === code
              ? 'bg-white/10 text-star shadow-[inset_0_0_0_1px_rgba(196,181,253,0.18)]'
              : 'text-mist/70 hover:text-star'
          }`}
          aria-pressed={language === code}
        >
          {code.toUpperCase()}
        </button>
      ))}
    </div>
  )
}
