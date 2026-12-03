import type { ReactNode } from 'react'
import { useEffect } from 'react'
import { Link, NavLink, useLocation } from 'react-router-dom'
import { AudioLines, Eye, House, LibraryBig, Settings2 } from 'lucide-react'
import { useI18n, type MessageKey } from '@/i18n'
import { Sigil } from './Sigil'
import { PwaBanners } from './PwaBanners'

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
    shortKey: 'nav.short.watcher',
    icon: Eye,
    match: (path) => path.startsWith('/watcher'),
    mobile: true,
    desktop: true,
  },
  {
    to: '/library',
    labelKey: 'nav.library',
    shortKey: 'nav.short.library',
    icon: LibraryBig,
    match: (path) => path.startsWith('/library'),
    mobile: true,
    desktop: true,
  },
]

function useSectionLabel(): MessageKey {
  const { pathname } = useLocation()
  if (pathname === '/') return 'nav.home'
  if (pathname.startsWith('/sound')) return 'nav.sound'
  if (pathname.startsWith('/watcher')) return 'nav.watcher'
  if (pathname.startsWith('/usage')) return 'nav.usage'
  if (pathname.startsWith('/settings')) return 'nav.settings'
  return 'nav.home'
}

function TopNav() {
  const { t } = useI18n()
  const items = NAV_ITEMS.filter((item) => item.desktop)
  return (
    <nav className="hidden items-center gap-1 md:flex" aria-label={t('nav.primary')}>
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
      <item.icon size={13} strokeWidth={2} />
      <span>{t(item.shortKey ?? item.labelKey)}</span>
    </NavLink>
  )
}

function MobileNav() {
  const { t } = useI18n()
  const location = useLocation()
  const items = NAV_ITEMS.filter((item) => item.mobile)
  return (
    <nav
      className="fixed inset-x-0 bottom-0 z-40 border-t border-line/70 bg-[#09080d]/95 backdrop-blur-md md:hidden"
      aria-label={t('nav.primary')}
      style={{ paddingBottom: 'var(--safe-bottom)' }}
    >
      <div className="mx-auto grid max-w-md grid-cols-4">
        {items.map((item) => {
          const active = item.match(location.pathname)
          return (
            <Link
              key={item.to}
              to={item.to}
              data-active={active}
              className={`flex flex-col items-center gap-1 px-0.5 pb-2 pt-2.5 text-[9px] font-semibold tracking-[0.02em] transition-colors ${
                active ? 'text-comic-yellow' : 'text-mist/65'
              }`}
            >
              <item.icon size={19} strokeWidth={active ? 2.2 : 1.8} />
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
  const { pathname } = useLocation()
  // The Watcher manages its own full-height column (growing thread + composer
  // pinned above the mobile nav), so it gets a fixed-height, non-scrolling
  // main. Every other page keeps the normal document flow.
  const tall = pathname.startsWith('/watcher')

  useEffect(() => {
    document.title = `${t(section)} · ${t('brand.name')}`
  }, [section, t])

  return (
    <div className="relative z-10 min-h-dvh">
      <header className="sticky top-0 z-30 border-b border-line/60 bg-[#09080d]/90 backdrop-blur-md">
        <div className="mx-auto flex h-[var(--shell-header)] w-full max-w-[var(--page-width)] items-center justify-between gap-3 px-3 sm:px-5 lg:px-7">
          <Link to="/" className="group flex min-w-0 items-center gap-2.5" aria-label={t('brand.name')}>
            <Sigil size={28} className="shrink-0" />
            <span className="truncate font-display text-[18px] tracking-[0.03em] text-star">
              BEYOND THE PANELS
            </span>
          </Link>

          <TopNav />

          <div className="flex items-center gap-1 sm:gap-1.5">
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
      </header>

      <main
        className={
          tall
            ? 'mx-auto flex h-[calc(100dvh_-_var(--shell-header))] w-full max-w-[var(--page-width)] flex-col overflow-hidden px-3 pb-[calc(3.25rem_+_var(--safe-bottom))] pt-3 sm:px-5 lg:px-7 lg:pb-2 lg:pt-5'
            : 'mx-auto w-full max-w-[var(--page-width)] px-3 pb-32 pt-4 sm:px-5 sm:pt-6 lg:px-7 lg:pb-24 lg:pt-7'
        }
      >
        {/* First in flow: the offline banner (when shown) pushes content down
            instead of overlaying it, and the Watcher's flex column shrinks. */}
        <PwaBanners />
        {children}
      </main>

      <MobileNav />
    </div>
  )
}
