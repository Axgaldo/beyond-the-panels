import { useState } from 'react'
import {
  Check,
  Cloud,
  Copy,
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
        <span className="chip">
          {result.sourceLanguage} → {result.targetLanguage.toUpperCase()}
        </span>
        {cached && (
          <span className="chip chip-violet" title={t('quick.cachedHint')}>
            {t('watcher.cached')}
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
        <ol className="mt-4 space-y-3.5">
          {result.bubbles.map((bubble) => {
            const Icon = KIND_ICONS[bubble.kind] ?? MessageCircle
            return (
              <li
                key={`${bubble.order}-${bubble.original.slice(0, 12)}`}
                className="speech-bubble"
                data-kind={bubble.kind}
              >
                <div className="flex items-start gap-2.5">
                  <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded border-2 border-ink bg-ink font-display text-[11px] tabular-nums text-paper">
                    {String(bubble.order).padStart(2, '0')}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="bubble-meta flex flex-wrap items-center gap-x-2 gap-y-1 text-[8px] font-extrabold uppercase tracking-[0.13em]">
                      <span className="flex items-center gap-1">
                        <Icon size={9} />
                        {t(`quick.bubble.${bubble.kind}` as never)}
                      </span>
                      {bubble.speaker && (
                        <span className="border-b border-current pb-0.5 normal-case tracking-normal">
                          {bubble.speaker}
                        </span>
                      )}
                    </div>
                    <p className="bubble-original mt-1.5 break-words text-[11px] leading-relaxed">{bubble.original}</p>
                    <p className="mt-1 break-words text-[14px] font-bold leading-snug">{bubble.translation}</p>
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
        <details className="mt-4 rounded-xl border border-line/50 bg-white/[0.015] px-3 py-2.5">
          <summary className="cursor-pointer text-[10px] font-semibold uppercase tracking-[0.1em] text-mist/55">
            {t('quick.glossary')}
            {characters.length > 0 ? ` · ${characters.length}` : ''}
            {glossary.length > 0 ? ` · ${glossary.length}` : ''}
          </summary>
          <div className="pt-3">
            {characters.length > 0 && (
              <div>
                <p className="eyebrow">{t('quick.characterNames')}</p>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {characters.map((name) => (
                    <span
                      key={name}
                      className="inline-flex items-center gap-1.5 rounded-full border border-line/60 px-2.5 py-1 text-[10px] text-cyan-100/80"
                    >
                      {name}
                      {onRemoveCharacter && (
                        <button
                          type="button"
                          onClick={() => onRemoveCharacter(name)}
                          className="-m-1 grid h-8 w-8 shrink-0 place-items-center rounded-md text-cyan-100/40 transition-colors hover:text-rose-200"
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
              <div className={characters.length > 0 ? 'mt-3' : ''}>
                <div className="flex flex-wrap items-center justify-between gap-1">
                  <p className="eyebrow">{t('quick.glossary')}</p>
                  <p className="text-[9px] text-mist/35">{t('quick.glossaryHint')}</p>
                </div>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {glossary.slice(0, 18).map((entry) => (
                    <span
                      key={`${entry.source}-${entry.target}`}
                      className="inline-flex items-center gap-1 rounded-full border border-line/60 px-2.5 py-1 text-[10px] text-violet-100/80"
                      title={`${entry.source} → ${entry.target}`}
                    >
                      <span className="text-mist/55">{entry.source}</span>
                      <span className="text-violet-200/40">→</span>
                      <span>{entry.target}</span>
                      {onRemoveTerm && (
                        <button
                          type="button"
                          onClick={() => onRemoveTerm(entry.source)}
                          className="ml-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-md text-violet-100/35 transition-colors hover:text-rose-200"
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
        </details>
      )}
    </div>
  )
}
