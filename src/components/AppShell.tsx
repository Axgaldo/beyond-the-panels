import type { ReactNode } from 'react'
import { useEffect } from 'react'
import { Link, NavLink, useLocation } from 'react-router-dom'
import {
  Activity,
  AudioLines,
  BookOpenText,
  Eye,
  House,
  MessagesSquare,
  ScanText,
  Settings2,
} from 'lucide-react'
import { useI18n, type MessageKey } from '@/i18n'
import { Sigil } from './Sigil'
import { LanguageToggle } from './LanguageToggle'
import { useTodayUsage } from '@/store/usage'

interface NavItem {
  to: string
  labelKey: MessageKey
  shortKey?: MessageKey
  icon: typeof AudioLines
  match: (path: string) => boolean
  mobile?: boolean
  desktop?: boolean
}

const NAV_ITEMS: NavItem[] = [
  {
    to: '/',
    labelKey: 'nav.home',
    shortKey: 'nav.short.home',
    icon: House,
    match: (path) => path === '/',
    mobile: true,
  },
  {
    to: '/sound',
    labelKey: 'nav.sound',
    shortKey: 'nav.short.sound',
    icon: AudioLines,
    match: (path) => path.startsWith('/sound'),
    mobile: true,
    desktop: true,
  },
  {
    to: '/watcher',
    labelKey: 'nav.watcher',
    shortKey: 'nav.short.ask',
    icon: Eye,
    match: (path) => path.startsWith('/watcher'),
    desktop: true,
  },
  {
    to: '/watcher/translate',
    labelKey: 'nav.translate',
    shortKey: 'nav.short.translate',
    icon: ScanText,
    match: (path) => path.startsWith('/watcher/translate'),
    mobile: true,
  },
  {
    to: '/watcher/ask',
    labelKey: 'nav.ask',
    shortKey: 'nav.short.ask',
    icon: MessagesSquare,
    match: (path) => path === '/watcher' || path.startsWith('/watcher/ask'),
    mobile: true,
  },
  {
    to: '/reading',
    labelKey: 'nav.reading',
    shortKey: 'nav.short.reading',
    icon: BookOpenText,
    match: (path) => path.startsWith('/reading'),
    mobile: true,
    desktop: true,
  },
  {
    to: '/usage',
    labelKey: 'nav.usage',
    icon: Activity,
    match: (path) => path.startsWith('/usage'),
  },
]

function useSectionLabel(): MessageKey {
  const { pathname } = useLocation()
  if (pathname === '/') return 'nav.home'
  if (pathname.startsWith('/sound')) return 'nav.sound'
  if (pathname.startsWith('/watcher/translate')) return 'nav.translate'
  if (pathname.startsWith('/watcher/ask')) return 'nav.ask'
  if (pathname.startsWith('/watcher')) return 'nav.watcher'
  if (pathname.startsWith('/reading')) return 'nav.reading'
  if (pathname.startsWith('/usage')) return 'nav.usage'
  if (pathname.startsWith('/settings')) return 'nav.settings'
  return 'nav.home'
}

function UsageChip() {
  const usage = useTodayUsage()
  const { t, formatNumber } = useI18n()
  return (
    <Link
      to="/usage"
      className="hidden items-center gap-1.5 border-2 border-line/70 bg-abyss px-2 py-1 text-[9px] font-extrabold uppercase tracking-[0.1em] text-mist transition-colors hover:border-comic-yellow/60 hover:text-comic-yellow sm:inline-flex"
      title={t('usage.title')}
    >
      <Activity size={10} />
      {formatNumber(usage.neurons, { maximumFractionDigits: 0 })}
      <span className="text-dim">{t('usage.neurons')}</span>
    </Link>
  )
}

function TopNav() {
  const { t } = useI18n()
  const items = NAV_ITEMS.filter((item) => item.desktop)
  return (
    <nav className="hidden items-center gap-1 lg:flex" aria-label={t('nav.primary')}>
      {items.map((item) => (
        <TopNavLink key={item.to} item={item} />
      ))}
    </nav>
  )
}

function TopNavLink({ item }: { item: NavItem }) {
  const { t } = useI18n()
  const location = useLocation()
  const active = item.match(location.pathname)
  return (
    <NavLink to={item.to} className="nav-link" data-active={active}>
      <item.icon size={13} strokeWidth={2.1} />
      <span>{t(item.labelKey)}</span>
    </NavLink>
  )
}

function MobileNav() {
  const { t } = useI18n()
  const location = useLocation()
  const items = NAV_ITEMS.filter((item) => item.mobile)
  return (
    <nav
      className="fixed inset-x-0 bottom-0 z-40 border-t-2 border-line/80 bg-[#07060b]/95 backdrop-blur-md lg:hidden"
      aria-label={t('nav.primary')}
      style={{ paddingBottom: 'var(--safe-bottom)' }}
    >
      <div className="mx-auto grid max-w-lg grid-cols-5">
        {items.map((item) => {
          const active = item.match(location.pathname)
          return (
            <Link
              key={item.to}
              to={item.to}
              data-active={active}
              className={`relative flex flex-col items-center gap-1 px-0.5 pb-2 pt-2 text-[8.5px] font-extrabold uppercase tracking-[0.04em] transition-colors ${
                active ? 'text-comic-yellow' : 'text-mist/70'
              }`}
            >
              {active && (
                <span className="absolute top-0 h-[3px] w-9 bg-comic-yellow shadow-[0_2px_0_rgba(0,0,0,0.8)]" />
              )}
              <item.icon size={18} strokeWidth={active ? 2.4 : 1.9} />
              <span className="max-w-full truncate">{t(item.shortKey ?? item.labelKey)}</span>
            </Link>
          )
        })}
      </div>
    </nav>
  )
}

export function AppShell({ children }: { children: ReactNode }) {
  const { t } = useI18n()
  const section = useSectionLabel()

  useEffect(() => {
    document.title = `${t(section)} · ${t('brand.name')}`
  }, [section, t])

  return (
    <div className="relative z-10 min-h-dvh">
      <header className="sticky top-0 z-30 border-b-2 border-line/80 bg-[#08070c]/92 backdrop-blur-md">
        <div className="mx-auto flex h-[62px] w-full max-w-[var(--page-width)] items-center justify-between gap-3 px-3 sm:px-5 lg:px-8">
          <Link to="/" className="group flex min-w-0 items-center gap-2.5" aria-label={t('brand.name')}>
            <Sigil size={32} className="shrink-0 transition-transform group-hover:rotate-6" />
            <span className="min-w-0 leading-none">
              <span className="block truncate font-display text-[17px] tracking-[0.04em] text-star">
                BEYOND THE PANELS
              </span>
              <span className="mt-1 hidden text-[8px] font-extrabold uppercase tracking-[0.19em] text-mist/60 sm:block">
                {t('brand.kicker')}
              </span>
            </span>
          </Link>

          <TopNav />

          <div className="flex items-center gap-1 sm:gap-2">
            <UsageChip />
            <LanguageToggle />
            <Link
              to="/usage"
              className="icon-btn h-8 w-8 sm:hidden"
              aria-label={t('nav.usage')}
              title={t('nav.usage')}
            >
              <Activity size={15} />
            </Link>
            <Link
              to="/settings"
              className="icon-btn h-8 w-8"
              aria-label={t('nav.settings')}
              title={t('nav.settings')}
            >
              <Settings2 size={16} />
            </Link>
          </div>
        </div>
        <div className="comic-panel-strip h-[3px] opacity-55" />
      </header>

      <main className="mx-auto w-full max-w-[var(--page-width)] px-3 pb-36 pt-5 sm:px-5 sm:pt-7 lg:px-8 lg:pb-28 lg:pt-9">
        {children}
      </main>

      <MobileNav />
    </div>
  )
}
