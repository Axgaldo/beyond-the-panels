import type { ReactNode } from 'react'
import { useEffect } from 'react'
import { Link, NavLink, useLocation } from 'react-router-dom'
import {
  Activity,
  AudioLines,
  BookOpenText,
  Eye,
  LayoutGrid,
  MessagesSquare,
  ScanText,
  Settings2,
} from 'lucide-react'
import { useI18n, type MessageKey } from '@/i18n'
import { Sigil } from './Sigil'
import { LanguageToggle } from './LanguageToggle'
import { useTodayUsage } from '@/store/usage'
import { usePrefsStore } from '@/store/prefs'

interface NavItem {
  to: string
  labelKey: MessageKey
  icon: typeof AudioLines
  match: (path: string) => boolean
  mobile?: boolean
}

const watcherMatch = (path: string) => path === '/watcher' || path === '/watcher/ask'

const NAV_ITEMS: NavItem[] = [
  {
    to: '/',
    labelKey: 'nav.home',
    icon: LayoutGrid,
    match: (path) => path === '/',
    mobile: true,
  },
  {
    to: '/sound',
    labelKey: 'nav.sound',
    icon: AudioLines,
    match: (path) => path.startsWith('/sound'),
    mobile: true,
  },
  {
    to: '/watcher/translate',
    labelKey: 'nav.translate',
    icon: ScanText,
    match: (path) => path.startsWith('/watcher/translate'),
    mobile: true,
  },
  {
    to: '/watcher/ask',
    labelKey: 'nav.ask',
    icon: MessagesSquare,
    match: (path) => path.startsWith('/watcher/ask'),
    mobile: true,
  },
  {
    to: '/reading',
    labelKey: 'nav.reading',
    icon: BookOpenText,
    match: (path) => path.startsWith('/reading'),
    mobile: true,
  },
  {
    to: '/watcher',
    labelKey: 'nav.watcher',
    icon: Eye,
    match: watcherMatch,
  },
  {
    to: '/usage',
    labelKey: 'nav.usage',
    icon: Activity,
    match: (path) => path.startsWith('/usage'),
  },
  {
    to: '/settings',
    labelKey: 'nav.settings',
    icon: Settings2,
    match: (path) => path.startsWith('/settings'),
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

function Wordmark() {
  return (
    <div className="leading-none">
      <div className="font-display text-[13px] font-semibold tracking-[0.24em] text-star">BEYOND</div>
      <div className="mt-1 text-[9px] font-medium tracking-[0.46em] text-mist/80">THE PANELS</div>
    </div>
  )
}

function UsageChip() {
  const usage = useTodayUsage()
  const { t, formatNumber } = useI18n()
  return (
    <Link
      to="/usage"
      className="chip chip-cyan hidden gap-1.5 hover:border-cyan-200/50 sm:inline-flex"
      title={t('usage.title')}
    >
      <Activity size={11} />
      <span>{formatNumber(usage.neurons, { maximumFractionDigits: 0 })}</span>
      <span className="text-cyan-100/60">{t('usage.neurons')}</span>
    </Link>
  )
}

function SidebarNav() {
  const { t } = useI18n()
  const items = NAV_ITEMS.filter((item) => !item.mobile)
  const mobileItems = NAV_ITEMS.filter((item) => item.mobile)

  return (
    <div className="flex h-full flex-col">
      <Link to="/" className="flex items-center gap-3 px-5 pb-7 pt-6">
        <Sigil size={38} animated />
        <Wordmark />
      </Link>

      <div className="px-5">
        <div className="divider" />
      </div>

      <nav className="mt-6 flex-1 space-y-7 overflow-y-auto px-3 pb-6 no-scrollbar" aria-label={t('nav.primary')}>
        <div className="space-y-1">
          <p className="eyebrow px-3 pb-2">{t('nav.sound')}</p>
          {mobileItems.slice(0, 2).map((item) => (
            <SidebarLink key={item.to} item={item} />
          ))}
          <SidebarLink key="/watcher" item={NAV_ITEMS.find((item) => item.to === '/watcher')!} />
        </div>

        <div className="space-y-1">
          <p className="eyebrow px-3 pb-2">{t('nav.watcher')}</p>
          {mobileItems.slice(2).map((item) => (
            <SidebarLink key={item.to} item={item} />
          ))}
        </div>

        <div className="space-y-1">
          <p className="eyebrow px-3 pb-2">{t('nav.usage')}</p>
          {items
            .filter((item) => item.to === '/usage' || item.to === '/settings')
            .map((item) => (
              <SidebarLink key={item.to} item={item} />
            ))}
        </div>
      </nav>

      <div className="border-t border-line/60 px-5 py-5">
        <div className="flex items-center gap-2 text-[10px] uppercase tracking-[0.22em] text-dim">
          <span className="inline-block h-1.5 w-1.5 rounded-full bg-emerald-300/80 shadow-[0_0_10px_rgba(110,231,183,0.7)]" />
          {t('ask.shieldActive')}
        </div>
        <p className="mt-3 text-[10px] tracking-[0.14em] text-dim/70">v0.1.0 · LOCAL FIRST</p>
      </div>
    </div>
  )
}

function SidebarLink({ item }: { item: NavItem }) {
  const { t } = useI18n()
  const Icon = item.icon
  const location = useLocation()
  const active = item.match(location.pathname)
  return (
    <NavLink to={item.to} className="nav-link" data-active={active}>
      <Icon size={16} strokeWidth={1.8} />
      <span className="truncate">{t(item.labelKey)}</span>
    </NavLink>
  )
}

function MobileNav() {
  const { t } = useI18n()
  const location = useLocation()
  const items = NAV_ITEMS.filter((item) => item.mobile)
  return (
    <nav
      className="fixed inset-x-0 bottom-0 z-40 border-t border-line/70 bg-[rgba(6,4,17,0.88)] backdrop-blur-2xl lg:hidden"
      aria-label={t('nav.primary')}
      style={{ paddingBottom: 'var(--safe-bottom)' }}
    >
      <div className="grid grid-cols-5">
        {items.map((item) => {
          const Icon = item.icon
          const active = item.match(location.pathname)
          return (
            <Link
              key={item.to}
              to={item.to}
              className={`relative flex flex-col items-center gap-1 px-1 pb-2 pt-2.5 text-[9px] font-medium tracking-wide transition-colors ${
                active ? 'text-cyan-100' : 'text-mist/75'
              }`}
            >
              {active && (
                <span className="absolute top-0 h-0.5 w-8 rounded-full bg-gradient-to-r from-cyan-300 to-violet-400 shadow-[0_0_12px_rgba(110,231,249,0.6)]" />
              )}
              <Icon size={18} strokeWidth={active ? 2.1 : 1.7} />
              <span className="max-w-full truncate">{t(item.labelKey)}</span>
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
  const reduceMotion = usePrefsStore((state) => state.reduceMotion)

  useEffect(() => {
    document.title = `${t(section)} · ${t('brand.name')}`
  }, [section, t])

  return (
    <div className={`relative z-10 min-h-dvh ${reduceMotion ? '' : ''}`}>
      <SidebarNav />

      <div className="lg:pl-[var(--sidebar-width)]">
        <header className="sticky top-0 z-30 border-b border-line/40 bg-[rgba(5,3,15,0.55)] backdrop-blur-xl">
          <div className="mx-auto flex h-16 max-w-[1440px] items-center justify-between gap-3 px-4 sm:px-6 lg:px-9">
            <div className="flex min-w-0 items-center gap-3 lg:hidden">
              <Sigil size={30} />
              <div className="min-w-0">
                <p className="font-display text-[10px] font-semibold tracking-[0.2em] text-star">
                  BEYOND THE PANELS
                </p>
                <p className="truncate text-[10px] tracking-[0.12em] text-mist/70">{t(section)}</p>
              </div>
            </div>

            <div className="hidden items-center gap-3 lg:flex">
              <span className="eyebrow">{t('brand.kicker')}</span>
            </div>

            <div className="flex items-center gap-1.5 sm:gap-2.5">
              <UsageChip />
              <LanguageToggle />
              <Link
                to="/settings"
                className="icon-btn"
                aria-label={t('nav.settings')}
                title={t('nav.settings')}
              >
                <Settings2 size={17} />
              </Link>
            </div>
          </div>
        </header>

        <main className="mx-auto w-full max-w-[1440px] px-4 pb-40 pt-6 sm:px-6 lg:px-9 lg:pb-32 lg:pt-9">
          {children}
        </main>
      </div>

      <MobileNav />
    </div>
  )
}
