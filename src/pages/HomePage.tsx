import { Link } from 'react-router-dom'
import {
  Activity,
  ArrowUpRight,
  AudioLines,
  BookOpenText,
  Download,
  Eye,
  Play,
  ShieldCheck,
  Sparkles,
} from 'lucide-react'
import { useI18n } from '@/i18n'
import { Sigil } from '@/components/Sigil'
import { useActiveSession, sessionPositionLabel } from '@/store/sessions'
import { useTodayUsage } from '@/store/usage'
import { formatNeurons } from '@/lib/format'

export default function HomePage() {
  const { t, formatNumber } = useI18n()
  const session = useActiveSession()
  const usage = useTodayUsage()
  const position = sessionPositionLabel(session)

  return (
    <div>
      <section className="panel relative mb-6 overflow-hidden rounded-[30px] px-6 pb-9 pt-10 sm:px-10 sm:pb-12 sm:pt-14 lg:px-14">
        <div className="pointer-events-none absolute inset-0">
          <div className="absolute -right-24 top-[-140px] h-[460px] w-[460px] rounded-full border border-violet-300/10" />
          <div className="absolute -right-8 top-[-80px] h-[340px] w-[340px] rounded-full border border-cyan-200/10" />
          <div className="absolute right-10 top-16 h-24 w-24 rounded-full bg-violet-500/20 blur-3xl" />
          <div className="absolute -bottom-24 right-1/4 h-56 w-56 rounded-full bg-cyan-400/10 blur-3xl" />
          <Sigil
            size={280}
            animated
            className="absolute -right-16 -top-12 opacity-[0.09] sm:right-2 sm:opacity-[0.12]"
          />
          <div className="absolute inset-x-0 bottom-0 h-32 bg-gradient-to-t from-[#05030f]/70 to-transparent" />
        </div>

        <div className="relative max-w-2xl">
          <p className="eyebrow eyebrow-cyan mb-5 flex items-center gap-2">
            <Sparkles size={11} />
            {t('home.kicker')}
          </p>
          <h1 className="display-title max-w-xl text-[clamp(2.5rem,7.2vw,4.7rem)]">
            <span className="text-gradient">{t('home.title')}</span>
          </h1>
          <p className="mt-5 max-w-xl text-[14px] leading-relaxed text-mist/85 sm:text-[15px]">
            {t('home.subtitle')}
          </p>

          <div className="mt-7 flex flex-wrap items-center gap-2.5">
            <Link to="/sound" className="btn btn-primary btn-lg">
              <AudioLines size={16} />
              {t('home.startSound')}
            </Link>
            <Link to="/watcher" className="btn btn-secondary btn-lg">
              <Eye size={16} />
              {t('home.startWatcher')}
            </Link>
          </div>

          <div className="mt-8 flex flex-wrap gap-x-5 gap-y-2 text-[10.5px] uppercase tracking-[0.16em] text-mist/55">
            <span className="flex items-center gap-1.5">
              <Download size={11} /> {t('home.featureOffline')}
            </span>
            <span className="flex items-center gap-1.5">
              <ShieldCheck size={11} /> {t('home.featurePrivate')}
            </span>
            <span className="flex items-center gap-1.5">
              <Activity size={11} /> {t('home.featureBudget')}
            </span>
          </div>
        </div>
      </section>

      <div className="grid gap-5 lg:grid-cols-2">
        <Link
          to="/sound"
          className="panel panel-interactive group relative min-h-[280px] overflow-hidden rounded-[26px] p-6 sm:p-7"
        >
          <div
            className="pointer-events-none absolute inset-0 opacity-80"
            style={{
              background:
                'radial-gradient(ellipse at 85% 10%, rgba(65,211,232,0.15), transparent 52%), radial-gradient(ellipse at 10% 100%, rgba(124,92,255,0.16), transparent 55%)',
            }}
          />
          <div className="pointer-events-none absolute -right-12 -top-10 h-56 w-56 rounded-full border border-cyan-200/10" />
          <div className="pointer-events-none absolute right-8 top-[52px] h-32 w-32 rounded-full border border-violet-300/10" />

          <div className="relative flex h-full flex-col">
            <div className="flex items-center justify-between">
              <span className="flex h-10 w-10 items-center justify-center rounded-2xl border border-cyan-200/20 bg-cyan-300/10 text-cyan-100 shadow-[0_0_30px_rgba(110,231,249,0.12)]">
                <AudioLines size={18} />
              </span>
              <ArrowUpRight
                size={18}
                className="text-mist/40 transition-all group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-cyan-200"
              />
            </div>
            <h2 className="mt-6 font-display text-2xl text-star">{t('home.soundTitle')}</h2>
            <p className="mt-2 max-w-md text-[13px] leading-relaxed text-mist/80">
              {t('home.soundDesc')}
            </p>
            <div className="mt-auto flex items-end justify-between gap-4 pt-6">
              <div className="flex items-end gap-1" aria-hidden="true">
                {[10, 22, 14, 30, 18, 36, 24, 12, 28, 16, 8, 20].map((height, index) => (
                  <span
                    key={index}
                    className="w-1 rounded-full bg-gradient-to-t from-cyan-400/30 to-cyan-200/90"
                    style={{ height: `${height}px`, opacity: 0.35 + index * 0.04 }}
                  />
                ))}
              </div>
              <span className="chip chip-cyan !text-[9px]">{t('home.soundStat')}</span>
            </div>
          </div>
        </Link>

        <Link
          to="/watcher"
          className="panel panel-interactive group relative min-h-[280px] overflow-hidden rounded-[26px] p-6 sm:p-7"
        >
          <div
            className="pointer-events-none absolute inset-0 opacity-80"
            style={{
              background:
                'radial-gradient(ellipse at 80% 0%, rgba(232,121,249,0.13), transparent 50%), radial-gradient(ellipse at 15% 100%, rgba(83,74,196,0.2), transparent 58%)',
            }}
          />
          <div className="pointer-events-none absolute inset-0 bg-[repeating-linear-gradient(0deg,rgba(255,255,255,0.035)_0px,rgba(255,255,255,0.035)_1px,transparent_1px,transparent_5px)] opacity-30" />
          <div className="pointer-events-none absolute -right-6 -top-6 opacity-30 transition-opacity group-hover:opacity-45">
            <Sigil size={190} />
          </div>

          <div className="relative flex h-full flex-col">
            <div className="flex items-center justify-between">
              <span className="flex h-10 w-10 items-center justify-center rounded-2xl border border-fuchsia-200/20 bg-fuchsia-300/10 text-fuchsia-100 shadow-[0_0_30px_rgba(232,121,249,0.12)]">
                <Eye size={18} />
              </span>
              <ArrowUpRight
                size={18}
                className="text-mist/40 transition-all group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-fuchsia-200"
              />
            </div>
            <h2 className="mt-6 font-display text-2xl text-star">{t('home.watcherTitle')}</h2>
            <p className="mt-2 max-w-md text-[13px] leading-relaxed text-mist/80">
              {t('home.watcherDesc')}
            </p>
            <div className="mt-auto flex flex-wrap items-center gap-2 pt-6">
              <span className="btn btn-secondary btn-sm">
                <Play size={12} />
                {t('home.quickAction')}
              </span>
              <span className="chip chip-violet !text-[9px]">{t('home.watcherStat')}</span>
            </div>
          </div>
        </Link>
      </div>

      <div className="mt-5 grid gap-5 lg:grid-cols-[1.15fr_0.85fr]">
        <section className="panel rounded-[26px] p-6 sm:p-7">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="eyebrow">{t('home.sessionKicker')}</p>
              <h2 className="mt-2 font-display text-xl text-star">
                {session ? session.title : t('reading.noActive')}
              </h2>
            </div>
            <Link to="/reading" className="btn btn-ghost btn-sm">
              <BookOpenText size={13} />
              {session ? t('home.sessionContinue') : t('home.sessionCreate')}
              <ArrowUpRight size={12} />
            </Link>
          </div>

          {session ? (
            <>
              <div className="mt-4 flex flex-wrap gap-2">
                {position ? (
                  <span className="chip chip-cyan">
                    {t('home.sessionPosition', { position })}
                  </span>
                ) : (
                  <span className="chip chip-amber">{t('home.sessionUnconfirmed')}</span>
                )}
                <span className="chip">{t('home.sessionPages', { count: session.pageCount })}</span>
              </div>
              <div className="mt-5 grid grid-cols-3 gap-3">
                <div className="panel-soft px-3 py-2.5">
                  <p className="text-[9px] uppercase tracking-[0.16em] text-dim">{t('stats.pages')}</p>
                  <p className="mt-1 font-display text-lg text-star">{formatNumber(session.pageCount)}</p>
                </div>
                <div className="panel-soft px-3 py-2.5">
                  <p className="text-[9px] uppercase tracking-[0.16em] text-dim">{t('stats.names')}</p>
                  <p className="mt-1 font-display text-lg text-star">
                    {formatNumber(session.charactersMet.length)}
                  </p>
                </div>
                <div className="panel-soft px-3 py-2.5">
                  <p className="text-[9px] uppercase tracking-[0.16em] text-dim">
                    {t('stats.neuronsToday')}
                  </p>
                  <p className="mt-1 font-display text-lg text-star">
                    {formatNeurons(usage.neurons)}
                  </p>
                </div>
              </div>
            </>
          ) : (
            <p className="mt-4 max-w-md text-[13px] leading-relaxed text-mist/75">
              {t('home.sessionEmpty')}
            </p>
          )}
        </section>

        <section className="panel relative overflow-hidden rounded-[26px] p-6 sm:p-7">
          <div className="pointer-events-none absolute -right-8 -top-8 opacity-15">
            <Sigil size={160} />
          </div>
          <p className="eyebrow eyebrow-cyan">{t('home.pledgeTitle')}</p>
          <blockquote className="relative mt-4 font-display text-[17px] leading-snug text-star/90">
            “{t('home.pledge')}”
          </blockquote>
          <div className="mt-5 flex items-center gap-2 text-[10px] uppercase tracking-[0.18em] text-mist/55">
            <span className="h-1.5 w-1.5 rounded-full bg-cyan-300/80 shadow-[0_0_10px_rgba(110,231,249,0.8)]" />
            {t('ask.spoilerShield')} · {t('ask.shieldActive')}
          </div>
        </section>
      </div>
    </div>
  )
}
