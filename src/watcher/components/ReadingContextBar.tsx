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
    <div className="panel-soft flex items-center gap-2.5 px-3 py-2.5">
      <span className="flex h-8 w-8 shrink-0 items-center justify-center border-2 border-line/70 text-violet-200">
        <BookOpenText size={14} />
      </span>
      <div className="min-w-0 flex-1">
        <div className="flex min-w-0 items-center gap-2">
          <p className="min-w-0 flex-1 truncate text-[12px] font-bold text-star">{session.title}</p>
          <RevealLevelBadge level={session.revealLevel} short />
        </div>
        <div className="mt-1 flex min-w-0 items-center gap-1.5 text-[9.5px]">
          {position ? (
            <span className="min-w-0 truncate text-cyan-100/70">
              {t('home.sessionPosition', { position })}
            </span>
          ) : (
            <span className="shrink-0 text-comic-yellow/85">{t('home.sessionUnconfirmed')}</span>
          )}
          <span className="shrink-0 text-mist/35">·</span>
          <span className="shrink-0 text-mist/55">
            {session.pageCount === 1
              ? t('common.pageOne')
              : t('common.pagesCount', { count: session.pageCount })}
          </span>
        </div>
      </div>
      <Link
        to="/reading"
        className="btn btn-ghost btn-sm shrink-0 !px-2"
        aria-label={t('ask.openSession')}
        title={t('ask.openSession')}
      >
        <SlidersHorizontal size={12} />
        <span className="hidden sm:inline">{t('ask.openSession')}</span>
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
