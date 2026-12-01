import { Link } from 'react-router-dom'
import {
  ArrowUpRight,
  BookOpenText,
  Check,
  CircleHelp,
  Eye,
  Fingerprint,
  MessagesSquare,
  ScanText,
  ShieldCheck,
  Sparkles,
} from 'lucide-react'
import { useI18n } from '@/i18n'
import { PageHeader } from '@/components/PageHeader'
import { RevealLevelBadge } from '@/components/RevealLevelBadge'
import { Sigil } from '@/components/Sigil'
import { useActiveSession, sessionPositionLabel } from '@/store/sessions'
import { useTodayUsage } from '@/store/usage'
import { formatNeurons } from '@/lib/format'

export default function WatcherHomePage() {
  const { t, formatNumber } = useI18n()
  const session = useActiveSession()
  const usage = useTodayUsage()
  const position = sessionPositionLabel(session)

  return (
    <div className="watcher-zone">
      <PageHeader
        eyebrow={t('brand.kicker')}
        title={t('home.watcherTitle')}
        description={t('home.watcherDesc')}
        actions={
          <span className="chip chip-cyan">
            <ShieldCheck size={11} />
            {t('ask.shieldActive')}
          </span>
        }
      />

      <div className="grid gap-5 lg:grid-cols-2">
        <Link
          to="/watcher/translate"
          className="panel panel-interactive group relative overflow-hidden rounded-[26px] p-6 sm:p-7"
        >
          <div
            className="pointer-events-none absolute inset-0"
            style={{
              background:
                'radial-gradient(ellipse at 90% 0%, rgba(110,231,249,0.14), transparent 55%)',
            }}
          />
          <div className="relative flex items-start justify-between">
            <span className="flex h-11 w-11 items-center justify-center rounded-2xl border border-cyan-200/20 bg-cyan-300/[0.08] text-cyan-100">
              <ScanText size={19} />
            </span>
            <ArrowUpRight size={18} className="text-mist/40 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
          </div>
          <p className="eyebrow eyebrow-cyan relative mt-6">{t('watcher.modeQuick')}</p>
          <h2 className="relative mt-2 font-display text-2xl text-star">{t('quick.title')}</h2>
          <p className="relative mt-2 text-[13px] leading-relaxed text-mist/80">{t('quick.subtitle')}</p>
          <ul className="relative mt-4 space-y-2">
            {[
              t('watcher.featureQueue'),
              t('watcher.featureGlossary'),
              t('watcher.featureCache'),
            ].map((item) => (
              <li key={item} className="flex items-start gap-2 text-[11.5px] text-mist/70">
                <Check size={12} className="mt-0.5 shrink-0 text-cyan-200/80" />
                {item}
              </li>
            ))}
          </ul>
          <span className="btn btn-secondary btn-sm relative mt-5">
            {t('watcher.openTranslate')}
            <ArrowUpRight size={12} />
          </span>
        </Link>

        <Link
          to="/watcher/ask"
          className="panel panel-interactive group relative overflow-hidden rounded-[26px] p-6 sm:p-7"
        >
          <div
            className="pointer-events-none absolute inset-0"
            style={{
              background:
                'radial-gradient(ellipse at 88% 0%, rgba(232,121,249,0.14), transparent 55%)',
            }}
          />
          <div className="pointer-events-none absolute -bottom-10 -right-10 opacity-[0.12]">
            <Sigil size={190} />
          </div>
          <div className="relative flex items-start justify-between">
            <span className="flex h-11 w-11 items-center justify-center rounded-2xl border border-fuchsia-200/20 bg-fuchsia-300/[0.08] text-fuchsia-100">
              <MessagesSquare size={19} />
            </span>
            <ArrowUpRight size={18} className="text-mist/40 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
          </div>
          <p className="eyebrow relative mt-6 text-fuchsia-200/80">{t('ask.spoilerShield')}</p>
          <h2 className="relative mt-2 font-display text-2xl text-star">{t('ask.title')}</h2>
          <p className="relative mt-2 text-[13px] leading-relaxed text-mist/80">{t('ask.subtitle')}</p>
          <ul className="relative mt-4 space-y-2">
            {[
              t('watcher.featureMultimodal'),
              t('watcher.featureBasis'),
              t('watcher.featureGate'),
            ].map((item) => (
              <li key={item} className="flex items-start gap-2 text-[11.5px] text-mist/70">
                <Check size={12} className="mt-0.5 shrink-0 text-fuchsia-200/80" />
                {item}
              </li>
            ))}
          </ul>
          <span className="btn btn-secondary btn-sm relative mt-5">
            {t('watcher.openAsk')}
            <ArrowUpRight size={12} />
          </span>
        </Link>
      </div>

      <div className="mt-5 grid gap-5 lg:grid-cols-[1fr_1.05fr]">
        <section className="panel rounded-[26px] p-6">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="eyebrow eyebrow-cyan">{t('home.sessionKicker')}</p>
              <h2 className="mt-2 font-display text-xl text-star">
                {session ? session.title : t('reading.noActive')}
              </h2>
            </div>
            <BookOpenText size={17} className="text-mist/40" />
          </div>

          {session ? (
            <>
              <div className="mt-3 flex flex-wrap gap-2">
                {position ? (
                  <span className="chip chip-cyan">{t('home.sessionPosition', { position })}</span>
                ) : (
                  <span className="chip chip-amber">{t('home.sessionUnconfirmed')}</span>
                )}
                <RevealLevelBadge level={session.revealLevel} />
              </div>
              <div className="mt-4 grid grid-cols-3 gap-2">
                <div className="panel-soft px-2.5 py-2">
                  <p className="font-display text-base text-star">{formatNumber(session.pageCount)}</p>
                  <p className="text-[9px] uppercase tracking-[0.14em] text-dim">{t('stats.pages')}</p>
                </div>
                <div className="panel-soft px-2.5 py-2">
                  <p className="font-display text-base text-star">
                    {formatNumber(session.charactersMet.length)}
                  </p>
                  <p className="text-[9px] uppercase tracking-[0.14em] text-dim">{t('stats.names')}</p>
                </div>
                <div className="panel-soft px-2.5 py-2">
                  <p className="font-display text-base text-star">{formatNeurons(usage.neurons)}</p>
                  <p className="text-[9px] uppercase tracking-[0.14em] text-dim">
                    {t('stats.neuronsToday')}
                  </p>
                </div>
              </div>
              <div className="mt-4 flex flex-wrap items-center gap-2">
                <Link to="/reading" className="btn btn-secondary btn-sm">
                  {t('home.sessionContinue')}
                  <ArrowUpRight size={11} />
                </Link>
                <Link to="/watcher/ask" className="btn btn-ghost btn-sm">
                  <Sparkles size={11} />
                  {t('watcher.openAsk')}
                </Link>
              </div>
            </>
          ) : (
            <>
              <p className="mt-3 text-[12.5px] leading-relaxed text-mist/70">
                {t('watcher.readingEmpty')}
              </p>
              <Link to="/reading" className="btn btn-secondary btn-sm mt-4">
                {t('watcher.startReading')}
              </Link>
            </>
          )}
        </section>

        <section className="panel relative overflow-hidden rounded-[26px] p-6">
          <div className="pointer-events-none absolute -right-8 -top-8 opacity-10">
            <Sigil size={150} />
          </div>
          <p className="eyebrow">{t('watcher.policyTitle')}</p>
          <div className="mt-3 space-y-3">
            {[
              {
                icon: Eye,
                title: t('watcher.policyObserved'),
                desc: t('watcher.policyObservedDesc'),
                color: 'text-cyan-200 border-cyan-200/20 bg-cyan-300/[0.06]',
              },
              {
                icon: Fingerprint,
                title: t('watcher.policyIdentified'),
                desc: t('watcher.policyIdentifiedDesc'),
                color: 'text-violet-200 border-violet-200/20 bg-violet-300/[0.06]',
              },
              {
                icon: CircleHelp,
                title: t('watcher.policyUnknown'),
                desc: t('watcher.policyUnknownDesc'),
                color: 'text-amber-200 border-amber-200/20 bg-amber-300/[0.06]',
              },
            ].map((row) => {
              const Icon = row.icon
              return (
                <div key={row.title} className="flex items-start gap-3">
                  <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border ${row.color}`}>
                    <Icon size={14} />
                  </span>
                  <div>
                    <p className="text-[12px] font-medium text-star">{row.title}</p>
                    <p className="text-[11px] leading-relaxed text-mist/60">{row.desc}</p>
                  </div>
                </div>
              )
            })}
          </div>
          <p className="mt-4 border-l-2 border-cyan-300/25 pl-3 text-[11px] italic leading-relaxed text-mist/55">
            {t('watcher.revealHint')}
          </p>
          <p className="mt-4 text-[9px] uppercase tracking-[0.16em] text-dim/60">{t('watcher.modelNote')}</p>
        </section>
      </div>
    </div>
  )
}
