import { useEffect, useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { ArrowUpRight, AudioLines, Eye, MessagesSquare, type LucideIcon } from 'lucide-react'
import { useI18n } from '@/i18n'
import { Sigil } from '@/components/Sigil'
import { publicAssetUrl } from '@/audio/catalog'
import {
  formatConversationDate,
  listConversations,
  type ConversationSummary,
} from '@/watcher/conversations'

/**
 * A portal card. Phones get a short horizontal row (icon, title, two-line
 * summary, arrow) so both cards and the tab bar fit on one screen; from `sm`
 * up it becomes the tall artwork card.
 */
function PortalCard({
  to,
  icon: Icon,
  title,
  description,
  iconClass,
  actionClass,
  openLabel,
  background,
}: {
  to: string
  icon: LucideIcon
  title: string
  description: string
  iconClass: string
  actionClass: string
  openLabel: string
  background: ReactNode
}) {
  return (
    <Link
      to={to}
      className="panel panel-interactive group relative flex min-h-[96px] items-center gap-3 overflow-hidden p-4 sm:block sm:min-h-[188px] sm:p-5"
    >
      {background}
      <div className="relative flex h-full w-full min-w-0 items-center gap-3 sm:flex-col sm:items-stretch">
        <div className="flex shrink-0 items-center justify-between sm:w-full">
          <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${iconClass}`}>
            <Icon size={18} />
          </span>
          <ArrowUpRight
            size={18}
            className="hidden text-mist/45 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5 sm:block"
          />
        </div>
        <div className="min-w-0 flex-1 sm:mt-6 sm:flex-none">
          <h2 className="font-display text-2xl leading-none text-star sm:text-3xl">{title}</h2>
          <p className="mt-1 line-clamp-2 text-[11px] leading-relaxed text-mist/65 sm:mt-1.5 sm:max-w-[290px] sm:text-[11.5px]">
            {description}
          </p>
        </div>
        <ArrowUpRight size={18} className="shrink-0 text-mist/45 sm:hidden" />
        <span
          className={`hidden pt-4 text-[10px] font-semibold uppercase tracking-[0.1em] sm:mt-auto sm:block ${actionClass}`}
        >
          {openLabel} →
        </span>
      </div>
    </Link>
  )
}

export default function HomePage() {
  const { t } = useI18n()
  const [recentChats, setRecentChats] = useState<ConversationSummary[]>([])

  useEffect(() => {
    let cancelled = false
    void listConversations().then((list) => {
      if (!cancelled) setRecentChats(list.slice(0, 3))
    })
    return () => {
      cancelled = true
    }
  }, [])

  return (
    <div className="mx-auto w-full min-w-0 max-w-5xl">
      <section className="mb-3 px-1 sm:mb-6 sm:pt-1">
        <p className="eyebrow eyebrow-cyan">{t('home.welcomeKicker')}</p>
        <h1 className="mt-1.5 font-display text-[clamp(1.8rem,6vw,3rem)] text-star sm:mt-2">
          {t('home.welcomeTitle')}
        </h1>
        <p className="mt-1.5 text-[12px] text-mist/70 sm:mt-2 sm:text-[13px]">{t('home.welcomeBody')}</p>
      </section>

      <div className="grid gap-2.5 sm:grid-cols-2 sm:gap-3">
        <PortalCard
          to="/sound"
          icon={AudioLines}
          title={t('home.soundTitle')}
          description={t('home.soundShort')}
          iconClass="bg-comic-yellow text-ink"
          actionClass="text-comic-yellow"
          openLabel={t('home.open')}
          background={
            <div className="absolute inset-0 opacity-40">
              <div className="absolute inset-0 grid grid-cols-3">
                {['rain', 'space', 'fire'].map((name) => (
                  <img
                    key={name}
                    src={publicAssetUrl(`images/ambience/${name}.webp`)}
                    alt=""
                    className="h-full w-full object-cover"
                  />
                ))}
              </div>
              <div className="absolute inset-0 bg-gradient-to-r from-[#111015] via-[#111015]/85 to-[#111015]/30" />
            </div>
          }
        />

        <PortalCard
          to="/watcher"
          icon={Eye}
          title={t('home.watcherTitle')}
          description={t('home.watcherShort')}
          iconClass="bg-magenta text-ink"
          actionClass="text-magenta"
          openLabel={t('home.open')}
          background={
            <div className="absolute inset-0 bg-[#0d0a18]">
              <div className="absolute -right-8 -top-8 opacity-20">
                <Sigil size={170} />
              </div>
              {/* Keeps the compact mobile row readable over the sigil. */}
              <div className="absolute inset-0 bg-gradient-to-r from-[#0d0a18] via-[#0d0a18]/80 to-transparent sm:hidden" />
            </div>
          }
        />
      </div>

      <section className="panel mt-3 p-3.5 sm:mt-4 sm:p-4">
        <div className="flex items-center justify-between gap-3">
          <p className="eyebrow eyebrow-violet">{t('home.recentChats')}</p>
          <Link to="/watcher" className="text-[10px] font-semibold uppercase tracking-[0.1em] text-magenta">
            {t('home.viewChats')} →
          </Link>
        </div>

        {recentChats.length === 0 ? (
          <p className="mt-2.5 text-[11.5px] leading-relaxed text-mist/55">
            {t('home.recentChatsEmpty')}
          </p>
        ) : (
          <ul className="mt-2.5 space-y-1.5">
            {recentChats.map((chat) => (
              <li key={chat.id}>
                <Link
                  to={`/watcher?chat=${chat.id}`}
                  className="panel-soft flex items-center gap-3 rounded-xl px-3 py-2 transition-colors hover:border-line"
                >
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-magenta/15 text-magenta">
                    <MessagesSquare size={14} />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[12px] font-semibold text-star">
                      {chat.title || t('watcher.untitled')}
                    </span>
                    <span className="block text-[9.5px] text-mist/45">
                      {formatConversationDate(chat.updatedAt)} ·{' '}
                      {chat.messageCount === 1
                        ? t('common.messageOne')
                        : t('common.messagesCount', { count: chat.messageCount })}
                    </span>
                  </span>
                  <ArrowUpRight size={14} className="shrink-0 text-mist/40" />
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  )
}
