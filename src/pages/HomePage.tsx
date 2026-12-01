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
import { publicAssetUrl } from '@/audio/catalog'
import { useActiveSession, sessionPositionLabel } from '@/store/sessions'
import { useTodayUsage } from '@/store/usage'
import { formatNeurons } from '@/lib/format'

const COVER_ART = ['rain', 'fire', 'space']

export default function HomePage() {
  const { t, formatNumber } = useI18n()
  const session = useActiveSession()
  const usage = useTodayUsage()
  const position = sessionPositionLabel(session)

  return (
    <div>
      <section className="panel relative overflow-hidden rounded-2xl">
        <div className="absolute inset-x-0 top-0 z-10 h-1.5 comic-panel-strip" />
        <div className="comic-burst right-[-6rem] top-[-10rem] opacity-[0.12]" />
        <div className="absolute -left-24 bottom-[-10rem] h-64 w-64 rounded-full bg-comic-red/[0.1]" />
        <div className="absolute inset-0 halftone opacity-30" />

        <div className="relative p-5 sm:p-8 lg:p-10">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="comic-kicker">
              <Sparkles size={10} />
              {t('home.kicker')} · ISSUE 01
            </span>
            <span className="hidden text-[8px] font-extrabold uppercase tracking-[0.18em] text-mist/45 lg:block">
              A COMIC READING COMPANION
            </span>
          </div>

          <div className="mt-6 grid gap-7 lg:grid-cols-[1.2fr_0.8fr] lg:items-end">
            <div>
              <h1 className="font-display text-[clamp(3rem,9vw,6.4rem)] leading-[0.8] text-star">
                EVERY PAGE HAS A
                <br />
                <span className="text-comic-yellow">UNIVERSE</span> BEHIND IT.
              </h1>
              <p className="mt-5 max-w-xl text-[13.5px] leading-relaxed text-mist/85">
                {t('home.subtitle')}
              </p>
              <div className="mt-6 flex flex-wrap items-center gap-2.5">
                <Link to="/sound" className="btn btn-primary btn-lg">
                  <AudioLines size={16} />
                  {t('home.startSound')}
                </Link>
                <Link to="/watcher" className="btn btn-secondary btn-lg">
                  <Eye size={16} />
                  {t('home.startWatcher')}
                </Link>
              </div>
            </div>

            <Link
              to="/sound"
              className="group relative hidden min-h-[220px] overflow-hidden rounded-xl border-2 border-line/70 lg:block"
              aria-label={t('home.soundTitle')}
            >
              <div className="absolute inset-0 grid grid-cols-2">
                {COVER_ART.map((name, index) => (
                  <img
                    key={name}
                    src={publicAssetUrl(`images/ambience/${name}.webp`)}
                    alt=""
                    className={`h-full w-full object-cover opacity-80 transition-transform duration-500 group-hover:scale-105 ${
                      index === 0 ? 'row-span-2' : ''
                    }`}
                  />
                ))}
              </div>
              <div className="absolute inset-0 bg-gradient-to-t from-[#08070c] via-transparent to-transparent" />
            <span className="absolute bottom-3 left-3 flex items-center gap-2 border-2 border-ink bg-comic-yellow px-2 py-1 font-display text-sm text-ink">
                <Play size={11} fill="currentColor" />
                {t('sound.enter')}
              </span>
            </Link>
          </div>

          <div className="mt-7 flex flex-wrap gap-x-5 gap-y-2 border-t-2 border-line/60 pt-4 text-[9px] font-extrabold uppercase tracking-[0.12em] text-mist/45">
            <span className="flex items-center gap-1.5">
              <Download size={10} /> {t('home.featureOffline')}
            </span>
            <span className="flex items-center gap-1.5">
              <ShieldCheck size={10} /> {t('home.featurePrivate')}
            </span>
            <span className="flex items-center gap-1.5">
              <Activity size={10} /> {t('home.featureBudget')}
            </span>
          </div>
        </div>
      </section>

      <div className="mt-4 grid gap-4 md:grid-cols-2">
        <Link
          to="/sound"
          className="panel panel-interactive relative min-h-[245px] min-w-0 overflow-hidden rounded-2xl p-5"
        >
          <div className="absolute inset-0 halftone opacity-20" />
          <div className="absolute -right-16 -top-20 h-64 w-64 rounded-full bg-comic-yellow/[0.13]" />
          <div className="relative flex h-full min-w-0 flex-col">
            <div className="flex items-center justify-between">
              <span className="flex h-11 w-11 items-center justify-center rounded-md border-2 border-ink bg-comic-yellow text-ink">
                <AudioLines size={20} />
              </span>
              <ArrowUpRight size={18} className="text-mist/40" />
            </div>
            <h2 className="mt-5 font-display text-4xl text-star">{t('home.soundTitle')}</h2>
            <p className="mt-2 max-w-md text-[12px] leading-relaxed text-mist/75">
              {t('home.soundDesc')}
            </p>
            <div className="mt-auto flex items-center justify-between gap-3 pt-5">
              <div className="flex gap-1.5">
                {COVER_ART.map((name) => (
                  <img
                    key={name}
                    src={publicAssetUrl(`images/ambience/${name}.webp`)}
                    alt=""
                    className="h-9 w-9 rounded border-2 border-line/60 object-cover"
                  />
                ))}
              </div>
              <span className="chip chip-amber !text-[8px]">{t('home.soundStat')}</span>
            </div>
          </div>
        </Link>

        <Link
          to="/watcher"
          className="watcher-zone panel-interactive group relative min-h-[245px] min-w-0 overflow-hidden rounded-2xl !p-5"
        >
          <div className="absolute -right-8 -top-8 opacity-25">
            <Sigil size={180} />
          </div>
          <div className="relative flex h-full min-w-0 flex-col">
            <div className="flex items-center justify-between">
              <span className="flex h-11 w-11 items-center justify-center rounded-md border-2 border-ink bg-magenta text-ink">
                <Eye size={20} />
              </span>
              <ArrowUpRight size={18} className="text-mist/40" />
            </div>
            <h2 className="mt-5 font-display text-4xl text-star">{t('home.watcherTitle')}</h2>
            <p className="mt-2 max-w-md text-[12px] leading-relaxed text-mist/75">
              {t('home.watcherDesc')}
            </p>
            <div className="mt-auto flex flex-wrap items-center gap-2 pt-5">
              <span className="btn btn-secondary btn-sm">
                <Play size={11} />
                {t('home.quickAction')}
              </span>
              <span className="chip chip-rose !text-[8px]">{t('home.watcherStat')}</span>
            </div>
          </div>
        </Link>
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-[1.15fr_0.85fr]">
        <section className="panel rounded-2xl p-5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="eyebrow eyebrow-cyan">{t('home.sessionKicker')}</p>
              <h2 className="mt-1.5 font-display text-3xl text-star">
                {session ? session.title : t('reading.noActive')}
              </h2>
            </div>
            <Link to="/reading" className="btn btn-secondary btn-sm shrink-0">
              <BookOpenText size={11} />
              {session ? t('home.sessionContinue') : t('home.sessionCreate')}
            </Link>
          </div>

          {session ? (
            <>
              <div className="mt-3 flex flex-wrap gap-1.5">
                {position ? (
                  <span className="chip chip-cyan">{t('home.sessionPosition', { position })}</span>
                ) : (
                  <span className="chip chip-amber">{t('home.sessionUnconfirmed')}</span>
                )}
                <span className="chip">{t('home.sessionPages', { count: session.pageCount })}</span>
              </div>
              <div className="mt-4 grid grid-cols-3 gap-2">
                {[
                  { label: t('stats.pages'), value: formatNumber(session.pageCount) },
                  { label: t('stats.names'), value: formatNumber(session.charactersMet.length) },
                  { label: t('stats.neuronsToday'), value: formatNeurons(usage.neurons) },
                ].map((stat) => (
                  <div key={stat.label} className="border-2 border-line/60 bg-abyss px-2 py-2">
                    <p className="font-display text-xl text-star">{stat.value}</p>
                    <p className="mt-0.5 text-[7px] font-extrabold uppercase tracking-[0.1em] text-dim">
                      {stat.label}
                    </p>
                  </div>
                ))}
              </div>
            </>
          ) : (
            <p className="mt-3 max-w-md text-[12px] leading-relaxed text-mist/70">
              {t('home.sessionEmpty')}
            </p>
          )}
        </section>

        <section className="panel relative min-w-0 overflow-hidden rounded-2xl p-5">
          <div className="absolute -right-10 -top-10 opacity-15">
            <Sigil size={150} />
          </div>
          <p className="eyebrow eyebrow-cyan">{t('home.pledgeTitle')}</p>
          <blockquote className="relative mt-3 font-display text-[18px] leading-tight text-star/90 sm:text-[20px]">
            “{t('home.pledge')}”
          </blockquote>
          <div className="mt-4 flex items-center gap-2 text-[8px] font-extrabold uppercase tracking-[0.14em] text-mist/50">
            <span className="h-1.5 w-1.5 bg-comic-yellow" />
            {t('ask.spoilerShield')} · {t('ask.shieldActive')}
          </div>
        </section>
      </div>
    </div>
  )
}
