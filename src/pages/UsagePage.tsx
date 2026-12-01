import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  Activity,
  ArrowUpRight,
  Brain,
  Coins,
  ExternalLink,
  Info,
  RotateCcw,
  ShieldCheck,
  Sparkles,
} from 'lucide-react'
import { estimateNeurons, MODEL_PRICING, utcDayKey } from '@shared/pricing'
import type { StoredUsage } from '@shared/types'
import { useI18n } from '@/i18n'
import { PageHeader } from '@/components/PageHeader'
import { Modal } from '@/components/Modal'
import { useUsageStore, usageLevel, usageRatio } from '@/store/usage'
import { formatNeurons, shortDate } from '@/lib/format'


const EMPTY: StoredUsage = {
  day: utcDayKey(),
  neurons: 0,
  requests: 0,
  promptTokens: 0,
  completionTokens: 0,
}

export default function UsagePage() {
  const { t, language, formatNumber } = useI18n()
  const days = useUsageStore((state) => state.days)
  const lastUsage = useUsageStore((state) => state.lastUsage)
  const resetToday = useUsageStore((state) => state.resetToday)
  const [resetOpen, setResetOpen] = useState(false)

  const todayKey = utcDayKey()
  const today = days[todayKey] ?? EMPTY
  const ratio = usageRatio(today)
  const level = usageLevel(today)
  const remaining = Math.max(0, MODEL_PRICING.freeNeuronsPerDay - today.neurons)
  const circumference = 2 * Math.PI * 52

  const history = useMemo(() => {
    return Array.from({ length: 7 }, (_, index) => {
      const date = new Date()
      date.setUTCDate(date.getUTCDate() - (6 - index))
      const key = date.toISOString().slice(0, 10)
      return days[key] ?? { ...EMPTY, day: key }
    })
  }, [days])

  const maxValue = Math.max(50, ...history.map((day) => day.neurons))
  const levelLabel =
    level === 'low'
      ? t('usage.low')
      : level === 'medium'
        ? t('usage.medium')
        : level === 'high'
          ? t('usage.high')
          : t('usage.exhausted')

  const translationEstimate = estimateNeurons(2000, 450)
  const askEstimate = estimateNeurons(2300, 350)

  return (
    <div>
      <PageHeader
        eyebrow={t('brand.kicker')}
        title={t('usage.title')}
        description={t('usage.subtitle')}
        actions={
          <span className="chip chip-cyan">
            <Activity size={11} />
            {t('usage.today', { day: shortDate(Date.now(), language) })}
          </span>
        }
      />

      <div className="grid gap-5 lg:grid-cols-[1.05fr_0.95fr]">
        <section className="panel rounded-[26px] p-6">
          <div className="flex flex-wrap items-center gap-6">
            <div className="relative h-[132px] w-[132px] shrink-0">
              <svg viewBox="0 0 132 132" className="h-full w-full -rotate-90">
                <circle
                  cx="66"
                  cy="66"
                  r="52"
                  fill="none"
                  stroke="rgba(255,255,255,0.06)"
                  strokeWidth="9"
                />
                <circle
                  cx="66"
                  cy="66"
                  r="52"
                  fill="none"
                  stroke="url(#usageGradient)"
                  strokeWidth="9"
                  strokeLinecap="round"
                  strokeDasharray={circumference}
                  strokeDashoffset={circumference * (1 - ratio)}
                  className="transition-[stroke-dashoffset] duration-700"
                />
                <defs>
                  <linearGradient id="usageGradient" x1="0" y1="0" x2="132" y2="132">
                    <stop stopColor="#6EE7F9" />
                    <stop offset="0.6" stopColor="#9A7DFF" />
                    <stop offset="1" stopColor="#E879F9" />
                  </linearGradient>
                </defs>
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center">
                <span className="font-display text-[26px] leading-none text-star">
                  {formatNeurons(today.neurons)}
                </span>
                <span className="mt-1 text-[9px] uppercase tracking-[0.18em] text-dim">
                  {t('usage.neurons')}
                </span>
              </div>
            </div>

            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="chip chip-violet">{levelLabel}</span>
                <span className="text-[10px] text-mist/50">
                  {t('usage.used', {
                    used: formatNumber(today.neurons, { maximumFractionDigits: 1 }),
                    total: formatNumber(MODEL_PRICING.freeNeuronsPerDay),
                  })}
                </span>
              </div>
              <p className="mt-3 font-display text-[clamp(1.8rem,4vw,2.6rem)] leading-none text-gradient">
                {formatNumber(remaining, { maximumFractionDigits: 0 })}
              </p>
              <p className="mt-1 text-[12px] text-mist/65">
                {t('usage.remaining', { remaining: formatNumber(remaining, { maximumFractionDigits: 0 }) })}
              </p>
              <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-white/[0.06]">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-cyan-300 via-violet-400 to-fuchsia-400 transition-all duration-700"
                  style={{ width: `${Math.max(1.5, ratio * 100)}%` }}
                />
              </div>
              <p className="mt-2 text-[9.5px] uppercase tracking-[0.16em] text-dim/60">
                {t('usage.budget')} · {formatNumber(MODEL_PRICING.freeNeuronsPerDay)}
              </p>
            </div>
          </div>

          {ratio >= 0.75 && (
            <div className="mt-5 flex items-start gap-2 rounded-xl border border-amber-200/20 bg-amber-200/[0.05] px-3 py-2.5 text-[11.5px] leading-relaxed text-amber-100/75">
              <Info size={13} className="mt-0.5 shrink-0" />
              {t('usage.warning')}
            </div>
          )}
        </section>

        <section className="panel rounded-[26px] p-6">
          <div className="flex items-center justify-between">
            <p className="eyebrow eyebrow-cyan">{t('usage.requests')}</p>
            <span className="chip !py-0.5 !text-[8.5px]">
              {t('common.today')} · UTC
            </span>
          </div>
          <div className="mt-4 grid grid-cols-2 gap-2.5">
            <Metric label={t('usage.requests')} value={formatNumber(today.requests)} icon={Activity} />
            <Metric
              label={t('usage.neurons')}
              value={formatNumber(today.neurons, { maximumFractionDigits: 1 })}
              icon={Coins}
            />
            <Metric label={t('usage.promptTokens')} value={formatNumber(today.promptTokens)} icon={Brain} />
            <Metric
              label={t('usage.completionTokens')}
              value={formatNumber(today.completionTokens)}
              icon={Sparkles}
            />
          </div>

          <div className="mt-5 h-[120px]">
            <div className="flex h-full items-end gap-2">
              {history.map((day) => {
                const active = day.day === todayKey
                return (
                  <div key={day.day} className="flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-1.5">
                    <span className="text-[8.5px] tabular-nums text-mist/50">
                      {day.neurons > 0 ? formatNeurons(day.neurons) : ''}
                    </span>
                    <div
                      className={`w-full rounded-t-md transition-all duration-500 ${
                        active
                          ? 'bg-gradient-to-t from-cyan-400/50 to-cyan-200/90'
                          : 'bg-gradient-to-t from-violet-500/25 to-violet-300/55'
                      }`}
                      style={{
                        height: `${Math.max(day.neurons > 0 ? 6 : 2, (day.neurons / maxValue) * 84)}px`,
                        opacity: day.neurons > 0 ? 1 : 0.25,
                      }}
                      title={`${day.day}: ${day.neurons.toFixed(1)} neurons`}
                    />
                    <span className={`text-[8.5px] ${active ? 'text-cyan-100' : 'text-mist/40'}`}>
                      {shortDate(new Date(`${day.day}T12:00:00Z`).getTime(), language)}
                    </span>
                  </div>
                )
              })}
            </div>
          </div>

          {today.requests === 0 && (
            <p className="mt-3 text-[10.5px] text-mist/45">{t('usage.noRequests')}</p>
          )}
        </section>
      </div>

      <div className="mt-5 grid gap-5 lg:grid-cols-2">
        <section className="panel rounded-[26px] p-6">
          <div className="flex items-center gap-2">
            <Sparkles size={14} className="text-cyan-200" />
            <p className="eyebrow eyebrow-cyan">{t('usage.perRequest')}</p>
          </div>
          <div className="mt-3 space-y-2">
            <div className="flex items-center justify-between gap-3 rounded-xl border border-line/60 bg-white/[0.018] px-3 py-2.5">
              <span className="text-[12px] text-mist/75">{t('quick.title')}</span>
              <span className="chip chip-cyan !py-0.5 !text-[9px]">
                {t('usage.translationCost', { neurons: translationEstimate.toFixed(0) })}
              </span>
            </div>
            <div className="flex items-center justify-between gap-3 rounded-xl border border-line/60 bg-white/[0.018] px-3 py-2.5">
              <span className="text-[12px] text-mist/75">{t('ask.title')}</span>
              <span className="chip chip-violet !py-0.5 !text-[9px]">
                {t('usage.askCost', { neurons: askEstimate.toFixed(0) })}
              </span>
            </div>
          </div>
          <p className="mt-3 text-[10.5px] leading-relaxed text-mist/50">{t('usage.estimatedNote')}</p>
          {lastUsage && (
            <p className="mt-2 text-[10px] text-dim/60">
              {t('usage.model')}: {lastUsage.model} · {lastUsage.promptTokens + lastUsage.completionTokens}{' '}
              tokens
            </p>
          )}
        </section>

        <section className="panel rounded-[26px] p-6">
          <div className="flex items-center justify-between">
            <p className="eyebrow">{t('usage.model')}</p>
            <span className="chip !py-0.5 !text-[8.5px]">{t('usage.pricing')} {MODEL_PRICING.pricingVersion}</span>
          </div>
          <p className="mt-2 font-display text-[17px] text-star">{MODEL_PRICING.label}</p>
          <p className="mt-1 font-mono text-[10px] text-mist/45">{MODEL_PRICING.id}</p>

          <div className="mt-4 grid grid-cols-2 gap-2">
            <div className="panel-soft px-3 py-2">
              <p className="text-[9px] uppercase tracking-[0.14em] text-dim">{t('usage.promptTokens')}</p>
              <p className="mt-1 text-[12px] text-star">
                {formatNumber(MODEL_PRICING.neuronsPerMillionInputTokens)} / M
              </p>
            </div>
            <div className="panel-soft px-3 py-2">
              <p className="text-[9px] uppercase tracking-[0.14em] text-dim">{t('usage.completionTokens')}</p>
              <p className="mt-1 text-[12px] text-star">
                {formatNumber(MODEL_PRICING.neuronsPerMillionOutputTokens)} / M
              </p>
            </div>
          </div>

          <div className="mt-4 flex flex-wrap items-center gap-2">
            <button type="button" className="btn btn-secondary btn-sm" onClick={() => setResetOpen(true)}>
              <RotateCcw size={12} />
              {t('usage.clear')}
            </button>
            <a
              href="https://dash.cloudflare.com/?to=/:account/ai/workers-ai"
              target="_blank"
              rel="noreferrer"
              className="btn btn-ghost btn-sm"
            >
              {t('usage.dashboard')}
              <ExternalLink size={11} />
            </a>
          </div>
          <p className="mt-3 flex items-center gap-1.5 text-[10px] text-mist/40">
            <ShieldCheck size={10} />
            {t('usage.privacy')}
          </p>
        </section>
      </div>

      <div className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-line/50 px-4 py-3 text-[10.5px] text-mist/45">
        <span>{t('usage.savedLocally')} · {t('usage.estimatedNote')}</span>
        <Link to="/settings" className="inline-flex items-center gap-1 text-cyan-200/70 hover:text-cyan-100">
          {t('settings.title')}
          <ArrowUpRight size={11} />
        </Link>
      </div>

      <Modal
        open={resetOpen}
        onClose={() => setResetOpen(false)}
        title={t('usage.clear')}
        description={t('usage.clearConfirm')}
        size="sm"
        footer={
          <>
            <button type="button" className="btn btn-ghost" onClick={() => setResetOpen(false)}>
              {t('common.cancel')}
            </button>
            <button
              type="button"
              className="btn btn-danger"
              onClick={() => {
                resetToday()
                setResetOpen(false)
              }}
            >
              {t('common.confirm')}
            </button>
          </>
        }
      >
        <p className="text-[12px] text-mist/60">{t('usage.estimatedNote')}</p>
      </Modal>
    </div>
  )
}

function Metric({
  label,
  value,
  icon: Icon,
}: {
  label: string
  value: string
  icon: typeof Activity
}) {
  return (
    <div className="rounded-xl border border-line/60 bg-white/[0.02] px-3 py-2.5">
      <div className="flex items-center justify-between gap-2">
        <p className="text-[9px] uppercase tracking-[0.14em] text-dim">{label}</p>
        <Icon size={11} className="text-mist/35" />
      </div>
      <p className="mt-1 font-display text-[17px] text-star">{value}</p>
    </div>
  )
}
