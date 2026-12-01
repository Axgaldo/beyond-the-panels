import { Link } from 'react-router-dom'
import { BookOpenText, ShieldCheck, SlidersHorizontal } from 'lucide-react'
import { useI18n } from '@/i18n'
import type { ReadingSession } from '@shared/types'
import { sessionPositionLabel } from '@/store/sessions'
import { RevealLevelBadge } from '@/components/RevealLevelBadge'

export function ReadingContextBar({ session }: { session: ReadingSession }) {
  const { t } = useI18n()
  const position = sessionPositionLabel(session)

  return (
    <div className="panel-soft flex flex-wrap items-center gap-3 px-3.5 py-2.5">
      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-line text-violet-200">
        <BookOpenText size={14} />
      </span>
      <div className="min-w-0 flex-1">
        <p className="truncate text-[12px] font-medium text-star">{session.title}</p>
        <div className="mt-0.5 flex flex-wrap items-center gap-2">
          {position ? (
            <span className="text-[10px] text-cyan-100/70">{t('home.sessionPosition', { position })}</span>
          ) : (
            <span className="text-[10px] text-amber-200/80">{t('home.sessionUnconfirmed')}</span>
          )}
          <span className="text-[10px] text-mist/40">·</span>
          <span className="text-[10px] text-mist/55">
            {t('home.sessionPages', { count: session.pageCount })}
          </span>
        </div>
      </div>
      <RevealLevelBadge level={session.revealLevel} />
      <Link to="/reading" className="btn btn-ghost btn-sm">
        <SlidersHorizontal size={11} />
        {t('ask.openSession')}
      </Link>
    </div>
  )
}

export function SpoilerShieldChip() {
  const { t } = useI18n()
  return (
    <span className="chip chip-cyan" title={t('ask.spoilerShieldHint')}>
      <ShieldCheck size={10} />
      {t('ask.shieldActive')}
    </span>
  )
}
