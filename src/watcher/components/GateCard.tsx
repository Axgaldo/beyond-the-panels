import { Link } from 'react-router-dom'
import { ImagePlus, RefreshCcw, ShieldAlert } from 'lucide-react'
import { useI18n } from '@/i18n'
import type { SpoilerGate } from '@shared/types'

function copyFor(code: string | undefined) {
  switch (code) {
    case 'ask-needs-image':
      return { title: 'ask.gateNeedsImage' as const, body: 'ask.gateNeedsImageBody' as const }
    case 'ask-confirm-progress':
      return { title: 'ask.gateNeedsProgress' as const, body: 'ask.gateNeedsProgressBody' as const }
    case 'ask-page-only-context':
      return { title: 'ask.gatePageOnly' as const, body: 'ask.gatePageOnlyBody' as const }
    case 'ask-future-blocked':
      return { title: 'ask.gateFuture' as const, body: 'ask.gateFutureBody' as const }
    case 'ask-guard-redacted':
      return { title: 'ask.gateRedacted' as const, body: 'ask.gateRedactedBody' as const }
    case 'ask-empty':
      return { title: 'ask.gateTitle' as const, body: 'gate.ask-empty' as const }
    default:
      return { title: 'ask.gateTitle' as const, body: 'gate.ask-confirm-progress' as const }
  }
}

export function GateCard({
  gate,
  onAttach,
  onRephrase,
}: {
  gate: SpoilerGate
  onAttach?: () => void
  onRephrase?: () => void
}) {
  const { t } = useI18n()
  const copy = copyFor(gate.code ?? gate.reason)

  return (
    <div className="rounded-2xl border border-amber-200/20 bg-amber-200/[0.05] p-4">
      <div className="flex items-start gap-3">
        <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-amber-200/25 bg-amber-200/10 text-amber-200">
          <ShieldAlert size={15} />
        </span>
        <div className="min-w-0 flex-1">
          <p className="font-display text-[14px] text-amber-50">{t(copy.title)}</p>
          <p className="mt-1 text-[12px] leading-relaxed text-amber-100/70">{t(copy.body)}</p>

          <div className="mt-3 flex flex-wrap items-center gap-2">
            {gate.requiredAction === 'confirm-progress' && (
              <Link to="/reading" className="btn btn-primary btn-sm">
                {t('ask.confirmProgressAction')}
              </Link>
            )}
            {gate.requiredAction === 'provide-image' && onAttach && (
              <button type="button" className="btn btn-primary btn-sm" onClick={onAttach}>
                <ImagePlus size={12} />
                {t('ask.attachAction')}
              </button>
            )}
            {gate.requiredAction === 'rephrase' && onRephrase && (
              <button type="button" className="btn btn-secondary btn-sm" onClick={onRephrase}>
                <RefreshCcw size={12} />
                {t('ask.rephraseAction')}
              </button>
            )}
            <Link to="/reading" className="btn btn-ghost btn-sm">
              {t('ask.openSession')}
            </Link>
          </div>
        </div>
      </div>
    </div>
  )
}
