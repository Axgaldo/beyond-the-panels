import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowUpRight, AudioLines, Eye, MessagesSquare } from 'lucide-react'
import { useI18n } from '@/i18n'
import { Sigil } from '@/components/Sigil'
import { publicAssetUrl } from '@/audio/catalog'
import {
  formatConversationDate,
  listConversations,
  type ConversationSummary,
} from '@/watcher/conversations'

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
    <div className="mx-auto max-w-5xl">
      <section className="mb-4 px-1 pt-1 sm:mb-6">
        <p className="eyebrow eyebrow-cyan">{t('home.welcomeKicker')}</p>
        <h1 className="mt-2 font-display text-[clamp(2rem,5vw,3rem)] text-star">
          {t('home.welcomeTitle')}
        </h1>
        <p className="mt-2 text-[13px] text-mist/70">{t('home.welcomeBody')}</p>
      </section>

      <div className="grid gap-3 sm:grid-cols-2">
        <Link
          to="/sound"
          className="panel panel-interactive group relative min-h-[188px] overflow-hidden p-5"
        >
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
          <div className="relative flex h-full flex-col">
            <div className="flex items-center justify-between">
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-comic-yellow text-ink">
                <AudioLines size={18} />
              </span>
              <ArrowUpRight size={18} className="text-mist/45 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
            </div>
            <h2 className="mt-6 font-display text-3xl text-star">{t('home.soundTitle')}</h2>
            <p className="mt-1 max-w-[290px] text-[11.5px] leading-relaxed text-mist/65">
              {t('home.soundShort')}
            </p>
            <span className="mt-auto pt-4 text-[10px] font-semibold uppercase tracking-[0.1em] text-comic-yellow">
              {t('home.open')} →
            </span>
          </div>
        </Link>

        <Link
          to="/watcher"
          className="panel panel-interactive group relative min-h-[188px] overflow-hidden bg-[#0d0a18] p-5"
        >
          <div className="absolute -right-8 -top-8 opacity-20">
            <Sigil size={170} />
          </div>
          <div className="relative flex h-full flex-col">
            <div className="flex items-center justify-between">
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-magenta text-ink">
                <Eye size={18} />
              </span>
              <ArrowUpRight size={18} className="text-mist/45 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
            </div>
            <h2 className="mt-6 font-display text-3xl text-star">{t('home.watcherTitle')}</h2>
            <p className="mt-1 max-w-[290px] text-[11.5px] leading-relaxed text-mist/65">
              {t('home.watcherShort')}
            </p>
            <span className="mt-auto pt-4 text-[10px] font-semibold uppercase tracking-[0.1em] text-magenta">
              {t('home.open')} →
            </span>
          </div>
        </Link>
      </div>

      <section className="panel mt-3 p-4 sm:mt-4">
        <div className="flex items-center justify-between gap-3">
          <p className="eyebrow eyebrow-violet">{t('home.recentChats')}</p>
          <Link to="/watcher" className="text-[10px] font-semibold uppercase tracking-[0.1em] text-magenta">
            {t('home.viewChats')} →
          </Link>
        </div>

        {recentChats.length === 0 ? (
          <p className="mt-3 text-[11.5px] leading-relaxed text-mist/55">
            {t('home.recentChatsEmpty')}
          </p>
        ) : (
          <ul className="mt-3 space-y-1.5">
            {recentChats.map((chat) => (
              <li key={chat.id}>
                <Link
                  to={`/watcher?chat=${chat.id}`}
                  className="panel-soft flex items-center gap-3 rounded-xl px-3 py-2.5 transition-colors hover:border-line"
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
