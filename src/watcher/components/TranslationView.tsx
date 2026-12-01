import { useState } from 'react'
import {
  Check,
  Cloud,
  Copy,
  Languages,
  MessageCircle,
  Quote,
  Signpost,
  Volume2,
} from 'lucide-react'
import { useI18n } from '@/i18n'
import type { BubbleKind, GlossaryEntry, TranslationResult } from '@shared/types'
import { notify } from '@/store/toast'

const KIND_ICONS: Record<BubbleKind, typeof MessageCircle> = {
  speech: MessageCircle,
  thought: Cloud,
  caption: Quote,
  sound: Volume2,
  sign: Signpost,
}

export function TranslationView({
  result,
  cached = false,
  glossary = [],
  characters = [],
  onRemoveTerm,
  onRemoveCharacter,
}: {
  result: TranslationResult
  cached?: boolean
  glossary?: GlossaryEntry[]
  characters?: string[]
  onRemoveTerm?: (source: string) => void
  onRemoveCharacter?: (name: string) => void
}) {
  const { t } = useI18n()
  const [copied, setCopied] = useState(false)

  const copyAll = async () => {
    const text = result.bubbles
      .map(
        (bubble) =>
          `${bubble.order}. ${bubble.speaker ? `${bubble.speaker}: ` : ''}${bubble.translation}`,
      )
      .join('\n')
    try {
      await navigator.clipboard.writeText(text)
      setCopied(true)
      notify(t('common.copied'), 'success')
      window.setTimeout(() => setCopied(false), 1800)
    } catch {
      notify(t('errors.copyFailed'), 'error')
    }
  }

  return (
    <div>
      <div className="flex flex-wrap items-center gap-2">
        <span className="chip chip-cyan">
          <Languages size={10} />
          {result.sourceLanguage} → {result.targetLanguage.toUpperCase()}
        </span>
        <span className="chip !text-[9px]">
          {result.readingDirection === 'rtl' ? t('quick.orderRtl') : t('quick.orderLtr')}
        </span>
        <span className="chip !text-[9px]">
          {t('quick.confidence')}: {t(`common.${result.confidence}` as never)}
        </span>
        {cached && (
          <span className="chip chip-violet" title={t('quick.cachedHint')}>
            {t('quick.cached')}
          </span>
        )}
        <button type="button" className="btn btn-ghost btn-sm ml-auto" onClick={() => void copyAll()}>
          {copied ? <Check size={12} /> : <Copy size={12} />}
          {copied ? t('common.copied') : t('common.copy')}
        </button>
      </div>

      {result.bubbles.length === 0 ? (
        <div className="panel-soft mt-4 p-6 text-center">
          <p className="font-display text-[15px] text-star">{t('quick.noText')}</p>
          <p className="mx-auto mt-1 max-w-sm text-[12px] text-mist/65">{t('quick.noTextHint')}</p>
        </div>
      ) : (
        <ol className="mt-4 space-y-2.5">
          {result.bubbles.map((bubble) => {
            const Icon = KIND_ICONS[bubble.kind] ?? MessageCircle
            return (
              <li
                key={`${bubble.order}-${bubble.original.slice(0, 12)}`}
                className="group relative rounded-2xl border border-line/70 bg-white/[0.02] p-3.5 transition-colors hover:border-violet-300/25"
              >
                <div className="flex items-start gap-3">
                  <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-line bg-void/60 font-display text-[10px] tabular-nums text-mist/70">
                    {bubble.order}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2 text-[9px] uppercase tracking-[0.16em] text-dim">
                      <span className="flex items-center gap-1">
                        <Icon size={9} />
                        {t(`quick.bubble.${bubble.kind}` as never)}
                      </span>
                      {bubble.speaker && (
                        <span className="text-cyan-200/80 normal-case tracking-normal">
                          {bubble.speaker}
                        </span>
                      )}
                    </div>
                    <p className="mt-1.5 text-[11.5px] leading-relaxed text-mist/55">
                      {bubble.original}
                    </p>
                    <p className="mt-1 text-[13.5px] font-medium leading-relaxed text-star">
                      {bubble.translation}
                    </p>
                  </div>
                </div>
              </li>
            )
          })}
        </ol>
      )}

      {result.notes && (
        <div className="mt-4 rounded-xl border border-amber-200/15 bg-amber-200/[0.045] px-3 py-2 text-[11.5px] text-amber-100/75">
          <span className="mr-1 font-semibold uppercase tracking-[0.14em]">{t('quick.notes')}:</span>
          {result.notes}
        </div>
      )}

      {(glossary.length > 0 || characters.length > 0) && (
        <div className="mt-5 rounded-2xl border border-line/60 bg-white/[0.015] p-3.5">
          {characters.length > 0 && (
            <div>
              <p className="eyebrow">{t('quick.characterNames')}</p>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {characters.map((name) => (
                  <span
                    key={name}
                    className="inline-flex items-center gap-1.5 rounded-full border border-cyan-200/20 bg-cyan-200/[0.06] px-2.5 py-1 text-[10.5px] text-cyan-100"
                  >
                    {name}
                    {onRemoveCharacter && (
                      <button
                        type="button"
                        onClick={() => onRemoveCharacter(name)}
                        className="text-cyan-100/50 transition-colors hover:text-rose-200"
                        aria-label={`${t('common.remove')} ${name}`}
                      >
                        ×
                      </button>
                    )}
                  </span>
                ))}
              </div>
            </div>
          )}

          {glossary.length > 0 && (
            <div className={characters.length > 0 ? 'mt-4' : ''}>
              <div className="flex flex-wrap items-center justify-between gap-1">
                <p className="eyebrow">{t('quick.glossary')}</p>
                <p className="text-[10px] text-mist/45">{t('quick.glossaryHint')}</p>
              </div>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {glossary.slice(0, 18).map((entry) => (
                  <span
                    key={`${entry.source}-${entry.target}`}
                    className="inline-flex items-center gap-1 rounded-full border border-violet-300/20 bg-violet-300/[0.07] px-2.5 py-1 text-[10.5px] text-violet-100/90"
                    title={`${entry.source} → ${entry.target}`}
                  >
                    <span className="text-mist/60">{entry.source}</span>
                    <span className="text-violet-200/50">→</span>
                    <span>{entry.target}</span>
                    {onRemoveTerm && (
                      <button
                        type="button"
                        onClick={() => onRemoveTerm(entry.source)}
                        className="ml-0.5 text-violet-100/40 transition-colors hover:text-rose-200"
                        aria-label={`${t('common.remove')} ${entry.source}`}
                      >
                        ×
                      </button>
                    )}
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
