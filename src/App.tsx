import { lazy, Suspense, useEffect } from 'react'
import { Navigate, Route, Routes, useLocation } from 'react-router-dom'
import { AppShell } from '@/components/AppShell'
import { CosmicBackground } from '@/components/CosmicBackground'
import { ErrorBoundary } from '@/components/ErrorBoundary'
import { NowPlayingBar } from '@/components/NowPlayingBar'
import { MixerSheet } from '@/audio/MixerSheet'
import { PwaBanners } from '@/components/PwaBanners'
import { Sigil } from '@/components/Sigil'
import { ToastViewport } from '@/components/ToastViewport'
import { useAudioStore } from '@/audio/store'
import { usePrefsStore } from '@/store/prefs'
import { useI18n } from '@/i18n'

const HomePage = lazy(() => import('@/pages/HomePage'))
const SoundPage = lazy(() => import('@/pages/SoundPage'))
const WatcherPage = lazy(() => import('@/pages/WatcherPage'))
const ReadingPage = lazy(() => import('@/pages/ReadingPage'))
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
      <PwaBanners />
      <AppShell>
        <ErrorBoundary>
          <Suspense fallback={<PageLoader />}>
            <div key={location.pathname} className="page-enter">
              <Routes>
                <Route path="/" element={<HomePage />} />
                <Route path="/sound" element={<SoundPage />} />
                <Route path="/watcher" element={<WatcherPage initialMode="translate" />} />
                <Route path="/watcher/translate" element={<WatcherPage initialMode="translate" />} />
                <Route path="/watcher/ask" element={<WatcherPage initialMode="ask" />} />
                <Route path="/reading" element={<ReadingPage />} />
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
    </>
  )
}
