import { lazy, Suspense, useEffect } from 'react'
import { Navigate, Route, Routes, useLocation } from 'react-router-dom'
import { AppShell } from '@/components/AppShell'
import { CosmicBackground } from '@/components/CosmicBackground'
import { ErrorBoundary } from '@/components/ErrorBoundary'
import { NowPlayingBar } from '@/components/NowPlayingBar'
import { MixerSheet } from '@/audio/MixerSheet'
import { MixPeek } from '@/audio/MixPeek'
import { Sigil } from '@/components/Sigil'
import { ToastViewport } from '@/components/ToastViewport'
import { useAudioStore } from '@/audio/store'
import { usePrefsStore } from '@/store/prefs'
import { hasPersistedFirebaseSession, useAuthStore } from '@/store/auth'
import { useSyncStore } from '@/store/sync'
import { useI18n } from '@/i18n'

const HomePage = lazy(() => import('@/pages/HomePage'))
const SoundPage = lazy(() => import('@/pages/SoundPage'))
const WatcherPage = lazy(() => import('@/pages/WatcherPage'))
const LibraryPage = lazy(() => import('@/pages/LibraryPage'))
const UsagePage = lazy(() => import('@/pages/UsagePage'))
const SettingsPage = lazy(() => import('@/pages/SettingsPage'))

function PageLoader() {
  const { t } = useI18n()
  return (
    <div className="flex min-h-[50vh] flex-col items-center justify-center gap-4 text-mist">
      <Sigil size={52} animated />
      <span className="eyebrow animate-pulse-soft">{t('common.loading')}</span>
    </div>
  )
}

export default function App() {
  const initAudio = useAudioStore((state) => state.init)
  const reduceMotion = usePrefsStore((state) => state.reduceMotion)
  const userId = useAuthStore((state) => state.user?.uid ?? null)
  const runSync = useSyncStore((state) => state.run)
  const location = useLocation()

  useEffect(() => {
    void initAudio()
    // Probe once, after the shell has settled, so empty audio slots are
    // labelled without delaying interaction.
    const timer = window.setTimeout(() => {
      void useAudioStore.getState().verifyAvailability()
    }, 1200)
    return () => window.clearTimeout(timer)
  }, [initAudio])

  // An existing account session must be restored even if the reader opens the
  // app on Home: without this, the Auth listener only started from Settings.
  // The localStorage check keeps the Firebase SDK out of anonymous launches.
  useEffect(() => {
    if (hasPersistedFirebaseSession()) void useAuthStore.getState().initAuth()
  }, [])

  // Automatic cloud sync: on sign-in/restore, and again when the app comes back
  // to the foreground or the network returns (the store throttles re-runs).
  useEffect(() => {
    if (userId) void runSync('auto')
    else useSyncStore.getState().reset()
  }, [userId, runSync])

  useEffect(() => {
    if (!userId) return
    const onVisible = () => {
      if (document.visibilityState === 'visible') void useSyncStore.getState().run('auto')
    }
    const onOnline = () => {
      void useSyncStore.getState().run('auto')
    }
    document.addEventListener('visibilitychange', onVisible)
    window.addEventListener('online', onOnline)
    return () => {
      document.removeEventListener('visibilitychange', onVisible)
      window.removeEventListener('online', onOnline)
    }
  }, [userId])

  useEffect(() => {
    document.documentElement.classList.toggle('reduce-motion', reduceMotion)
    document.documentElement.classList.toggle('allow-motion', !reduceMotion)
  }, [reduceMotion])

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'auto' })
  }, [location.pathname])

  return (
    <>
      <CosmicBackground />
      <ToastViewport />
      <AppShell>
        <ErrorBoundary>
          <Suspense fallback={<PageLoader />}>
            <div key={location.pathname} className="page-enter flex h-full min-h-0 flex-col">
              <Routes>
                <Route path="/" element={<HomePage />} />
                <Route path="/sound" element={<SoundPage />} />
                <Route path="/watcher" element={<WatcherPage />} />
                <Route path="/watcher/translate" element={<WatcherPage />} />
                <Route path="/watcher/ask" element={<WatcherPage />} />
                <Route path="/library" element={<LibraryPage />} />
                <Route path="/reading" element={<Navigate to="/watcher" replace />} />
                <Route path="/usage" element={<UsagePage />} />
                <Route path="/settings" element={<SettingsPage />} />
                <Route path="*" element={<Navigate to="/" replace />} />
              </Routes>
            </div>
          </Suspense>
        </ErrorBoundary>
      </AppShell>
      <NowPlayingBar />
      <MixerSheet />
      <MixPeek />
    </>
  )
}

