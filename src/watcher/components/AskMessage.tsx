import { ChevronDown, ScanEye, ShieldCheck, Sparkles, UserRound } from 'lucide-react'
import { Link } from 'react-router-dom'
import { useI18n } from '@/i18n'
import type { ChatMessage } from '../chatTypes'
import { usePageImageUrl } from '../usePageImageUrl'
import { Sigil } from '@/components/Sigil'
import { GateCard } from './GateCard'

const confidenceClass: Record<'high' | 'medium' | 'low', string> = {
  high: 'chip chip-cyan !py-0.5 !text-[8.5px]',
  medium: 'chip chip-violet !py-0.5 !text-[8.5px]',
  low: 'chip chip-amber !py-0.5 !text-[8.5px]',
}

export function AskMessageView({
  message,
  onSuggestion,
  onAttach,
  onRephrase,
}: {
  message: ChatMessage
  onSuggestion?: (question: string) => void
  onAttach?: () => void
  onRephrase?: () => void
}) {
  const { t } = useI18n()
  const imageUrl = usePageImageUrl(message.imageId)

  if (message.role === 'user') {
    return (
      <div className="flex justify-end gap-2.5">
        <div className="max-w-[88%] sm:max-w-[78%]">
          {imageUrl && (
            <img
              src={imageUrl}
              alt={t('ask.imageAttached')}
              className="mb-2 ml-auto max-h-56 rounded-xl border border-line object-contain"
              loading="lazy"
            />
          )}
          {message.translation && (
            <div className="mb-1.5 flex justify-end">
              <span className="chip chip-violet !py-0.5 !text-[8.5px]">{t('ask.translationReused')}</span>
            </div>
          )}
          <div className="chat-bubble-user px-4 py-2.5">
            <p className="whitespace-pre-line text-[13px] font-medium leading-relaxed text-ink">
              {message.text}
            </p>
          </div>
        </div>
        <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-violet-300/25 bg-violet-400/10 text-violet-100">
          <UserRound size={13} />
        </span>
      </div>
    )
  }

  const answer = message.answer

  return (
    <div className="flex gap-2.5">
      <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-cyan-200/20 bg-cyan-200/[0.06]">
        <Sigil size={20} />
      </span>
      <div className="min-w-0 max-w-[92%] flex-1">
        <div className="mb-1.5 flex flex-wrap items-center gap-2">
          <span className="eyebrow eyebrow-cyan !text-[9px]">{t('ask.watcher')}</span>
          <span className="flex items-center gap-1 text-[9px] uppercase tracking-[0.14em] text-mist/45">
            <ShieldCheck size={9} />
            {t('ask.shieldActive')}
          </span>
        </div>

        {message.error && (
          <div className="rounded-2xl border border-rose-300/20 bg-rose-400/[0.06] px-4 py-3">
            <p className="text-[12.5px] text-rose-100/90">{message.text}</p>
            {message.errorCode === 'no_backend' && (
              <Link to="/settings" className="btn btn-secondary btn-sm mt-2">
                {t('settings.configureWorker')}
              </Link>
            )}
          </div>
        )}

        {!message.error && message.gate && (message.gate.decision === 'clarify' || message.gate.decision === 'refuse') && (
          <GateCard gate={message.gate} onAttach={onAttach} onRephrase={onRephrase} />
        )}

        {!message.error && answer && message.gate?.decision !== 'clarify' && message.gate?.decision !== 'refuse' && (
          <div className="rounded-lg rounded-tl-none border-2 border-line/80 bg-[#0e0b1d] px-4 py-3.5 shadow-[4px_4px_0_rgba(0,0,0,0.5)]">
            <p className="whitespace-pre-line text-[13px] leading-relaxed text-star/92">{answer.answer}</p>

            {message.gate?.code === 'ask-guard-redacted' && (
              <p className="mt-2 rounded-lg border border-amber-200/15 bg-amber-200/[0.05] px-2.5 py-1.5 text-[10.5px] text-amber-100/70">
                {t('gate.ask-guard-redacted')}
              </p>
            )}

            {answer.spoilerRisk !== 'none' && (
              <p className="mt-2 flex items-start gap-1.5 text-[10.5px] text-amber-200/75">
                <ScanEye size={11} className="mt-0.5 shrink-0" />
                {t('ask.spoilerWarning')}
              </p>
            )}

            <div className="mt-3 flex flex-wrap items-center gap-1.5">
              <span className="chip !py-0.5 !text-[8.5px]">
                {t('ask.basis')}:{' '}
                {answer.basis === 'observed'
                  ? t('ask.basisObserved')
                  : answer.basis === 'identified'
                    ? t('ask.basisIdentified')
                    : t('ask.basisUnconfirmed')}
              </span>
              {typeof message.neurons === 'number' && message.neurons > 0 && (
                <span className="chip chip-violet !py-0.5 !text-[8.5px]">
                  {t('ask.usageThisAnswer', { neurons: message.neurons.toFixed(1) })}
                </span>
              )}
            </div>

            {answer.observations.length > 0 && (
              <details className="group mt-3 rounded-xl border border-line/60 bg-void/25 px-3 py-2">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-2 text-[10.5px] font-medium uppercase tracking-[0.14em] text-cyan-100/75">
                  {t('ask.observed')}
                  <ChevronDown size={12} className="transition-transform group-open:rotate-180" />
                </summary>
                <ul className="mt-2 space-y-1">
                  {answer.observations.map((observation, index) => (
                    <li key={index} className="flex gap-2 text-[11.5px] leading-relaxed text-mist/75">
                      <span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-cyan-300/70" />
                      {observation}
                    </li>
                  ))}
                </ul>
              </details>
            )}

            {answer.identifications.length > 0 && (
              <div className="mt-2.5 rounded-xl border border-violet-300/15 bg-violet-300/[0.04] px-3 py-2">
                <p className="text-[10px] font-medium uppercase tracking-[0.14em] text-violet-100/70">
                  {t('ask.identified')}
                </p>
                <ul className="mt-1.5 space-y-1.5">
                  {answer.identifications.map((identification, index) => (
                    <li key={index} className="flex flex-wrap items-center gap-2 text-[11.5px] text-mist/80">
                      <span className="min-w-0 flex-1">{identification.claim}</span>
                      <span className={confidenceClass[identification.confidence]}>
                        {t(`common.${identification.confidence}` as never)}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {answer.followUp && (
              <p className="mt-3 border-l-2 border-cyan-300/30 pl-2.5 text-[11.5px] italic leading-relaxed text-mist/65">
                <span className="not-italic font-medium text-mist/45">{t('ask.followUp')}: </span>
                {answer.followUp}
              </p>
            )}
          </div>
        )}

        {!message.error &&
          message.gate?.decision === 'answer' &&
          answer &&
          (answer.suggestedQuestions?.length ?? 0) > 0 &&
          onSuggestion && (
            <div className="mt-2 flex flex-wrap gap-1.5">
              {answer.suggestedQuestions?.map((question) => (
                <button
                  key={question}
                  type="button"
                  className="chip !normal-case !tracking-normal transition-colors hover:border-cyan-200/40 hover:text-cyan-100"
                  onClick={() => onSuggestion(question)}
                >
                  <Sparkles size={9} />
                  {question}
                </button>
              ))}
            </div>
          )}
      </div>
    </div>
  )
}
