import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  Activity,
  AlertTriangle,
  Check,
  Cloud,
  CloudUpload,
  Download,
  Languages,
  Loader2,
  LogIn,
  RotateCcw,
  Server,
  ShieldCheck,
  SlidersHorizontal,
  Trash2,
  UserRound,
  Volume2,
  VolumeX,
} from 'lucide-react'
import { checkHealth, getBackendUrl } from '@/watcher/api'
import { watcherErrorKey } from '@/watcher/errors'
import { clearImages, countImages, imageStorageBytes } from '@/watcher/image'
import { useSessionStore } from '@/store/sessions'
import { clearTranslations, countTranslations } from '@/watcher/translationCache'
import { getAudioStorageSize, listAudioAssets, listPersonalAudioTracks } from '@/audio/localLibrary'
import { useAudioStore } from '@/audio/store'
import { AudioLibraryModal } from '@/audio/AudioLibrary'
import { clearAllLocalData, isStorageAvailable } from '@/lib/db'
import { useI18n, type MessageKey } from '@/i18n'
import { isFirebaseConfigured } from '@/firebase/client'
import { useAuthStore } from '@/store/auth'
import { useSyncStore } from '@/store/sync'
import { PageHeader } from '@/components/PageHeader'
import { Modal } from '@/components/Modal'
import { AudioSlider } from '@/components/AudioSlider'
import { usePrefsStore } from '@/store/prefs'
import { useUsageStore } from '@/store/usage'
import { useInstallPrompt } from '@/pwa/install'
import { formatBytes } from '@/lib/format'
import { APP_VERSION, GITHUB_URL, GITHUB_USER, REPOSITORY_URL } from '@/lib/appInfo'
import { notify } from '@/store/toast'
import { REVEAL_LEVELS, TRANSLATION_LANGUAGES, LANGUAGE_NAMES } from '@shared/types'

type TestState = 'idle' | 'testing' | 'ok' | 'fail'

interface StorageStats {
  images: number
  imageBytes: number
  translations: number
  audio: number
  audioBytes: number
}

const EMPTY_STATS: StorageStats = {
  images: 0,
  imageBytes: 0,
  translations: 0,
  audio: 0,
  audioBytes: 0,
}

export default function SettingsPage() {
  const { t, language, formatNumber } = useI18n()
  const reduceMotion = usePrefsStore((state) => state.reduceMotion)
  const setReduceMotion = usePrefsStore((state) => state.setReduceMotion)
  const defaultRevealLevel = usePrefsStore((state) => state.defaultRevealLevel)
  const setDefaultRevealLevel = usePrefsStore((state) => state.setDefaultRevealLevel)
  const defaultTargetLanguage = usePrefsStore((state) => state.defaultTargetLanguage)
  const setDefaultTargetLanguage = usePrefsStore((state) => state.setDefaultTargetLanguage)
  const backendUrl = usePrefsStore((state) => state.backendUrl)
  const setBackendUrl = usePrefsStore((state) => state.setBackendUrl)

  const user = useAuthStore((state) => state.user)
  const authBusy = useAuthStore((state) => state.busy)
  const authErrorKey = useAuthStore((state) => state.errorKey)
  const initAuth = useAuthStore((state) => state.initAuth)
  const signInWithGoogle = useAuthStore((state) => state.signInWithGoogle)
  const signInWithEmail = useAuthStore((state) => state.signInWithEmail)
  const signUpWithEmail = useAuthStore((state) => state.signUpWithEmail)
  const signOutFirebase = useAuthStore((state) => state.signOutFirebase)
  const syncStatus = useSyncStore((state) => state.status)
  const lastSyncAt = useSyncStore((state) => state.lastSyncAt)
  const lastSyncResult = useSyncStore((state) => state.lastResult)
  const runSync = useSyncStore((state) => state.run)
  const [emailInput, setEmailInput] = useState('')
  const [passwordInput, setPasswordInput] = useState('')
  const [signUpMode, setSignUpMode] = useState(false)

  useEffect(() => {
    if (isFirebaseConfigured()) void initAuth()
  }, [initAuth])

  const syncMessage = (() => {
    if (syncStatus === 'syncing') return t('account.syncWorking')
    if (lastSyncResult?.errorKey) return t(lastSyncResult.errorKey)
    if (lastSyncResult) {
      const total = lastSyncResult.pulled + lastSyncResult.pushed
      return total === 0
        ? t('account.syncDoneAll')
        : total === 1
          ? t('account.syncDoneOne')
          : t('account.syncDoneCount', {
              pulled: lastSyncResult.pulled,
              pushed: lastSyncResult.pushed,
            })
    }
    if (lastSyncAt) {
      return t('account.lastSync', {
        time: new Intl.DateTimeFormat(language, { hour: '2-digit', minute: '2-digit' }).format(
          lastSyncAt,
        ),
      })
    }
    return null
  })()

  const masterVolume = useAudioStore((state) => state.masterVolume)
  const muted = useAudioStore((state) => state.muted)
  const setMasterVolume = useAudioStore((state) => state.setMasterVolume)
  const setMuted = useAudioStore((state) => state.setMuted)
  const forgetLocalAudio = useAudioStore((state) => state.forgetLocalAudio)
  const stopAll = useAudioStore((state) => state.stopAll)
  const refreshLibrary = useAudioStore((state) => state.refreshLibrary)

  const resetAllUsage = useUsageStore((state) => state.resetAll)
  const install = useInstallPrompt()

  const [draftUrl, setDraftUrl] = useState(backendUrl)
  const [testState, setTestState] = useState<TestState>('idle')
  const [testDetail, setTestDetail] = useState('')
  const [libraryOpen, setLibraryOpen] = useState(false)
  const [stats, setStats] = useState<StorageStats>(EMPTY_STATS)
  const [pending, setPending] = useState<{
    title: string
    body: string
    label: string
    action: () => void | Promise<void>
  } | null>(null)

  const refreshStats = async () => {
    const [images, imageBytes, translations, audio, personalTracks] = await Promise.all([
      countImages(),
      imageStorageBytes(),
      countTranslations(),
      listAudioAssets(),
      listPersonalAudioTracks(),
    ])
    setStats({
      images,
      imageBytes,
      translations,
      audio: audio.length + personalTracks.length,
      audioBytes: await getAudioStorageSize(),
    })
  }

  useEffect(() => {
    void refreshStats()
  }, [libraryOpen])

  useEffect(() => {
    setDraftUrl(backendUrl)
  }, [backendUrl])

  const saveBackend = () => {
    const clean = draftUrl.trim().replace(/\/+$/, '')
    if (clean && !/^https?:\/\//i.test(clean)) {
      notify(t('errors.network'), 'error')
      return
    }
    if (clean === backendUrl) return
    setBackendUrl(clean)
    notify(t('settings.saved'), 'success')
    setTestState('idle')
  }

  const testConnection = async () => {
    const clean = draftUrl.trim().replace(/\/+$/, '')
    if (clean && !/^https?:\/\//i.test(clean)) {
      notify(t('errors.network'), 'error')
      return
    }
    setBackendUrl(clean)
    setTestState('testing')
    setTestDetail('')
    try {
      const health = await checkHealth()
      setTestState('ok')
      setTestDetail(health.model)
    } catch (error) {
      setTestState('fail')
      setTestDetail(t(watcherErrorKey(error)))
    }
  }

  const confirmClear = (input: {
    title: string
    body: string
    label: string
    action: () => void | Promise<void>
  }) => setPending(input)

  const eraseEverything = async () => {
    stopAll()
    useSessionStore.setState({ sessions: [], activeSessionId: null })
    resetAllUsage()
    await clearAllLocalData()
    for (const key of ['btp.audio', 'btp.prefs', 'btp.sessions', 'btp.usage', 'btp.language']) {
      localStorage.removeItem(key)
    }
    sessionStorage.removeItem('btp.handoff')
    window.location.reload()
  }

  return (
    <div>
      <PageHeader
        title={t('settings.title')}
        description={t('settings.subtitle')}
        actions={
          install.available ? (
            <button type="button" className="btn btn-primary btn-sm" onClick={() => void install.install()}>
              <Download size={13} />
              {t('settings.installAction')}
            </button>
          ) : (
            <span className="chip">
              <Check size={10} />
              {install.standalone ? t('settings.installed') : `${t('settings.version')} ${APP_VERSION}`}
            </span>
          )
        }
      />

      <div className="grid gap-5 xl:grid-cols-2">
        <section className="panel rounded-[26px] p-5 sm:p-6">
          <div className="flex items-center gap-2">
            <Languages size={15} className="text-cyan-200" />
            <p className="eyebrow eyebrow-cyan">{t('settings.interface')}</p>
          </div>

          <div className="mt-5 flex items-center justify-between gap-4 border-t border-line/60 pt-4">
            <div>
              <p className="text-[12px] font-medium text-star">{t('settings.reduceMotion')}</p>
              <p className="mt-0.5 text-[10.5px] text-mist/50">{t('settings.reduceMotionHint')}</p>
            </div>
            <Toggle checked={reduceMotion} onChange={setReduceMotion} label={t('settings.reduceMotion')} />
          </div>

          <div className="mt-4 flex flex-col gap-3 border-t border-line/60 pt-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="text-[12px] font-medium text-star">{t('settings.installTitle')}</p>
              <p className="mt-0.5 text-[10.5px] text-mist/50">{t('settings.installBody')}</p>
            </div>
            {install.available ? (
              <button type="button" className="btn btn-secondary btn-sm shrink-0 self-start" onClick={() => void install.install()}>
                <Download size={11} />
                {t('settings.installAction')}
              </button>
            ) : (
              <span className="max-w-full self-start text-[9px] font-extrabold uppercase leading-relaxed tracking-[0.08em] text-mist/45 sm:max-w-[210px] sm:text-right">
                {install.standalone ? t('settings.installed') : t('pwa.installHint')}
              </span>
            )}
          </div>
        </section>

        <section className="panel rounded-[26px] p-5 sm:p-6">
          <div className="flex items-center gap-2">
            <Volume2 size={15} className="text-violet-200" />
            <p className="eyebrow">{t('settings.audio')}</p>
          </div>
          <div className="mt-4 flex items-center gap-3">
            <button
              type="button"
              className="icon-btn h-9 w-9 shrink-0"
              onClick={() => setMuted(!muted)}
              aria-label={muted ? t('audio.unmute') : t('audio.mute')}
            >
              {muted || masterVolume === 0 ? <VolumeX size={16} /> : <Volume2 size={16} />}
            </button>
            <AudioSlider
              value={muted ? 0 : masterVolume}
              onChange={(value) => {
                if (muted) setMuted(false)
                setMasterVolume(value)
              }}
              label={t('audio.masterVolume')}
            />
            <span className="w-10 text-right text-[11px] tabular-nums text-mist/60">
              {formatNumber(Math.round((muted ? 0 : masterVolume) * 100))}%
            </span>
          </div>

          <div className="mt-4 rounded-xl border border-line/70 bg-white/[0.018] p-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="text-[12px] font-medium text-star">{t('settings.audioLibrary')}</p>
                <p className="mt-0.5 text-[10.5px] text-mist/50">{t('settings.audioLibraryHint')}</p>
              </div>
              <button type="button" className="btn btn-secondary btn-sm" onClick={() => setLibraryOpen(true)}>
                <SlidersHorizontal size={11} />
                {t('settings.manageAudio')}
              </button>
            </div>
            <p className="mt-2 text-[10px] text-mist/45">
              {t('settings.audioStored', {
                count: stats.audio,
                size: formatBytes(stats.audioBytes, language),
              })}
            </p>
          </div>

          <div className="mt-3 flex items-center justify-between gap-3">
            <p className="text-[10.5px] leading-relaxed text-mist/45">{t('audio.audioNote')}</p>
            <button
              type="button"
              className="btn btn-ghost btn-sm shrink-0 text-rose-200/70"
              onClick={() =>
                confirmClear({
                  title: t('settings.clearAudio'),
                  body: t('settings.clearAudioConfirm'),
                  label: t('common.delete'),
                  action: async () => {
                    const { clearAudioAssets } = await import('@/audio/localLibrary')
                    stopAll()
                    await clearAudioAssets()
                    forgetLocalAudio()
                    await refreshLibrary()
                    await refreshStats()
                    setPending(null)
                    notify(t('settings.cleared'), 'success')
                  },
                })
              }
            >
              <Trash2 size={11} />
              {t('common.clear')}
            </button>
          </div>
        </section>

        {isFirebaseConfigured() && (
          <section className="panel rounded-[26px] p-5 sm:p-6">
            <div className="flex items-center gap-2">
              <Cloud size={15} className="text-cyan-200" />
              <p className="eyebrow eyebrow-cyan">{t('account.title')}</p>
            </div>

            <p className="mt-3 text-[10.5px] leading-relaxed text-mist/55">
              {t('account.cloudHint')}
            </p>

            <div className="mt-4">
              {user ? (
                <div className="space-y-3">
                  <div className="flex items-center gap-2">
                    <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-cyan-200/10 text-cyan-100">
                      <UserRound size={14} />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-[9px] uppercase tracking-[0.14em] text-mist/45">
                        {t('account.signedInAs')}
                      </span>
                      <span className="block truncate text-[12px] font-semibold text-star">
                        {user.email ?? user.uid}
                      </span>
                    </span>
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm shrink-0"
                      onClick={() => void signOutFirebase()}
                      disabled={authBusy}
                    >
                      {t('account.signOut')}
                    </button>
                  </div>
                  <div className="flex items-center justify-between gap-3 border-t border-line/60 pt-3">
                    <button
                      type="button"
                      className="btn btn-primary btn-sm shrink-0"
                      onClick={() => void runSync('manual')}
                      disabled={authBusy || syncStatus === 'syncing'}
                    >
                      {syncStatus === 'syncing' ? (
                        <Loader2 size={12} className="animate-spin" />
                      ) : (
                        <CloudUpload size={12} />
                      )}
                      {syncStatus === 'syncing' ? t('account.syncWorking') : t('account.syncAll')}
                    </button>
                    {syncMessage && (
                      <span
                        className={`min-w-0 flex-1 text-right text-[10px] leading-snug ${
                          lastSyncResult?.errorKey ? 'text-rose-200/75' : 'text-mist/60'
                        }`}
                        title={lastSyncResult?.errorCode ?? undefined}
                      >
                        {syncMessage}
                      </span>
                    )}
                  </div>
                  <p className="text-[10px] leading-relaxed text-mist/45">
                    {t('account.autoSyncHint')}
                  </p>
                </div>
              ) : (
                <div className="space-y-3">
                  <button
                    type="button"
                    className="btn btn-secondary w-full justify-center"
                    onClick={() => void signInWithGoogle()}
                    disabled={authBusy}
                  >
                    {authBusy ? <Loader2 size={13} className="animate-spin" /> : <LogIn size={13} />}
                    {t('account.signInGoogle')}
                  </button>
                  <form
                    className="space-y-2 border-t border-line/60 pt-3"
                    onSubmit={(event) => {
                      event.preventDefault()
                      if (signUpMode) {
                        void signUpWithEmail(emailInput, passwordInput)
                      } else {
                        void signInWithEmail(emailInput, passwordInput)
                      }
                    }}
                  >
                    <input
                      className="field"
                      type="email"
                      value={emailInput}
                      onChange={(event) => setEmailInput(event.target.value)}
                      placeholder={t('account.email')}
                      aria-label={t('account.email')}
                      autoComplete="email"
                      required
                    />
                    <input
                      className="field"
                      type="password"
                      value={passwordInput}
                      onChange={(event) => setPasswordInput(event.target.value)}
                      placeholder={t('account.password')}
                      aria-label={t('account.password')}
                      autoComplete={signUpMode ? 'new-password' : 'current-password'}
                      minLength={6}
                      required
                    />
                    <div className="flex items-center justify-between gap-2">
                      <button
                        type="button"
                        className="text-[10px] text-cyan-100/80 underline decoration-line underline-offset-2 hover:text-cyan-100"
                        onClick={() => setSignUpMode((mode) => !mode)}
                      >
                        {signUpMode ? t('account.signInEmail') : t('account.signUpEmail')}
                      </button>
                      <button type="submit" className="btn btn-primary btn-sm" disabled={authBusy}>
                        {signUpMode ? t('account.signUpEmail') : t('account.signInEmail')}
                      </button>
                    </div>
                  </form>
                  {authErrorKey && (
                    <p className="text-[10.5px] text-rose-200/80">{t(authErrorKey as MessageKey)}</p>
                  )}
                </div>
              )}
            </div>
          </section>
        )}

        <section className="panel rounded-[26px] p-5 sm:p-6 xl:col-span-2">
          <div className="flex items-center gap-2">
            <Server size={15} className="text-cyan-200" />
            <p className="eyebrow eyebrow-cyan">{t('settings.watcher')}</p>
          </div>

          <div className="mt-4 grid gap-5 lg:grid-cols-[1.3fr_1fr]">
            <div>
              <label className="block text-[12px] font-medium text-star" htmlFor="backend-url">
                {t('settings.backendUrl')}
              </label>
              <p className="mt-0.5 text-[10.5px] leading-relaxed text-mist/50">
                {t('settings.backendUrlHint')}
              </p>
              <div className="mt-2 flex flex-wrap items-center gap-2">
                <input
                  id="backend-url"
                  value={draftUrl}
                  onChange={(event) => setDraftUrl(event.target.value)}
                  onBlur={saveBackend}
                  placeholder={t('settings.backendUrlPlaceholder')}
                  className="field min-w-0 flex-1 font-mono !text-[11.5px]"
                  spellCheck={false}
                  inputMode="url"
                />
                <button type="button" className="btn btn-secondary btn-sm" onClick={saveBackend}>
                  {t('common.save')}
                </button>
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  onClick={() => void testConnection()}
                  disabled={testState === 'testing'}
                >
                  {testState === 'testing' ? (
                    <Loader2 size={11} className="animate-spin" />
                  ) : (
                    <Activity size={11} />
                  )}
                  {testState === 'testing' ? t('settings.testing') : t('settings.testConnection')}
                </button>
              </div>

              {testState !== 'idle' && (
                <div
                  className={`mt-2 flex items-start gap-2 rounded-xl border px-3 py-2 text-[10.5px] ${
                    testState === 'ok'
                      ? 'border-emerald-300/20 bg-emerald-300/[0.05] text-emerald-100/80'
                      : testState === 'fail'
                        ? 'border-rose-300/20 bg-rose-300/[0.05] text-rose-100/80'
                        : 'border-line/60 text-mist/60'
                  }`}
                >
                  {testState === 'ok' ? (
                    <Check size={12} className="mt-0.5 shrink-0" />
                  ) : testState === 'fail' ? (
                    <AlertTriangle size={12} className="mt-0.5 shrink-0" />
                  ) : (
                    <Loader2 size={12} className="mt-0.5 shrink-0 animate-spin" />
                  )}
                  <span>
                    {testState === 'ok'
                      ? t('settings.connected', { model: testDetail })
                      : testState === 'fail'
                        ? `${t('settings.connectionFailed')} · ${testDetail}`
                        : t('settings.testing')}
                  </span>
                </div>
              )}

              <p className="mt-2 text-[10px] leading-relaxed text-mist/40">
                {getBackendUrl()
                  ? `Runtime: ${getBackendUrl()}`
                  : t('errors.noBackendBody')}
              </p>
            </div>

            <div className="space-y-3">
              <div>
                <p className="text-[12px] font-medium text-star">{t('settings.defaultReveal')}</p>
                <p className="mt-0.5 text-[10.5px] text-mist/50">{t('settings.defaultRevealHint')}</p>
                <select
                  value={defaultRevealLevel}
                  onChange={(event) =>
                    setDefaultRevealLevel(event.target.value as typeof defaultRevealLevel)
                  }
                  className="field field-select mt-1.5 !py-2 !text-[11.5px]"
                >
                  {REVEAL_LEVELS.map((level) => (
                    <option key={level} value={level}>
                      {level === 'page-only'
                        ? t('reading.revealPageOnly')
                        : level === 'confirmed-context'
                          ? t('reading.revealConfirmed')
                          : t('reading.revealExtended')}
                    </option>
                  ))}
                </select>
                <p className="mt-1 text-[9.5px] text-amber-200/50">{t('settings.revealWarning')}</p>
              </div>

              <div>
                <p className="text-[12px] font-medium text-star">{t('settings.defaultTarget')}</p>
                <select
                  value={defaultTargetLanguage}
                  onChange={(event) =>
                    setDefaultTargetLanguage(event.target.value as typeof defaultTargetLanguage)
                  }
                  className="field field-select mt-1.5 !py-2 !text-[11.5px]"
                >
                  {TRANSLATION_LANGUAGES.map((code) => (
                    <option key={code} value={code}>
                      {LANGUAGE_NAMES[code]}
                    </option>
                  ))}
                </select>
              </div>

              <p className="flex items-start gap-1.5 rounded-lg border border-line/60 px-2.5 py-2 text-[10px] leading-relaxed text-mist/45">
                <ShieldCheck size={11} className="mt-0.5 shrink-0 text-cyan-200/60" />
                {t('settings.modelNote')}
              </p>
            </div>
          </div>

          <details className="mt-4 rounded-xl border border-line/60 bg-white/[0.015] px-3 py-2">
            <summary className="cursor-pointer text-[10.5px] font-medium uppercase tracking-[0.14em] text-mist/50">
              {t('settings.developer')}
            </summary>
            <div className="mt-2 space-y-1.5 font-mono text-[10.5px] text-mist/55">
              <p className="text-mist/70">{t('settings.configureWorker')}</p>
              <p>cd worker &amp;&amp; npx wrangler login</p>
              <p>npx wrangler deploy --config worker/wrangler.jsonc</p>
              <p className="font-sans text-[10px] text-mist/40">{t('settings.backendUrlHint')}</p>
            </div>
          </details>
        </section>

        <section className="panel rounded-[26px] p-5 sm:p-6 xl:col-span-2">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="eyebrow">{t('settings.data')}</p>
              <p className="mt-1 text-[11px] text-mist/50">{t('settings.dataHint')}</p>
            </div>
            <span className="chip !py-0.5 !text-[8.5px]">{t('usage.savedLocally')}</span>
          </div>

          <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
            <MiniStat label={t('settings.clearImages')} value={formatNumber(stats.images)} />
            <MiniStat label={t('settings.clearTranslations')} value={formatNumber(stats.translations)} />
            <MiniStat label={t('settings.audioLibrary')} value={formatNumber(stats.audio)} />
            <MiniStat
              label={t('settings.storageUsage')}
              value={formatBytes(stats.imageBytes + stats.audioBytes, language)}
            />
          </div>

          {!isStorageAvailable() && (
            <p className="mt-3 rounded-lg border border-amber-200/20 bg-amber-200/[0.04] px-3 py-2 text-[10.5px] text-amber-100/70">
              {t('settings.storageUnavailable')}
            </p>
          )}

          <div className="mt-4 flex flex-wrap gap-2">
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() =>
                confirmClear({
                  title: t('settings.clearTranslations'),
                  body: t('settings.clearTranslationsConfirm'),
                  label: t('common.clear'),
                  action: async () => {
                    await clearTranslations()
                    await refreshStats()
                    setPending(null)
                    notify(t('settings.cleared'), 'success')
                  },
                })
              }
            >
              <Trash2 size={11} />
              {t('settings.clearTranslations')}
            </button>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() =>
                confirmClear({
                  title: t('settings.clearImages'),
                  body: t('settings.clearImagesConfirm'),
                  label: t('common.clear'),
                  action: async () => {
                    await clearImages()
                    await refreshStats()
                    setPending(null)
                    notify(t('settings.cleared'), 'success')
                  },
                })
              }
            >
              <Trash2 size={11} />
              {t('settings.clearImages')}
            </button>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() =>
                confirmClear({
                  title: t('settings.clearUsage'),
                  body: t('settings.clearUsageConfirm'),
                  label: t('common.clear'),
                  action: () => {
                    resetAllUsage()
                    setPending(null)
                    notify(t('settings.cleared'), 'success')
                  },
                })
              }
            >
              <RotateCcw size={11} />
              {t('settings.clearUsage')}
            </button>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() =>
                confirmClear({
                  title: t('settings.clearAll'),
                  body: t('settings.clearAllConfirm'),
                  label: t('settings.confirmClear'),
                  action: eraseEverything,
                })
              }
            >
              <Trash2 size={11} />
              {t('settings.clearAll')}
            </button>
          </div>

          <p className="mt-3 flex items-center gap-1.5 text-[10px] text-mist/40">
            <Check size={10} />
            {t('settings.dataHint')} {t('reading.savedLocally')}
          </p>
          <Link
            to="/usage"
            className="mt-3 inline-flex items-center gap-1.5 text-[10px] font-semibold text-mist/50 hover:text-comic-yellow"
          >
            <Activity size={10} />
            {t('nav.usage')}
            <span aria-hidden="true">→</span>
          </Link>
        </section>

        <section className="panel rounded-[26px] p-5 sm:p-6 xl:col-span-2">
          <div className="grid gap-5 lg:grid-cols-2">
            <div>
              <p className="eyebrow eyebrow-cyan">{t('settings.privacyTitle')}</p>
              <p className="mt-2 text-[11.5px] leading-relaxed text-mist/60">{t('settings.privacyBody')}</p>
            </div>
            <div>
              <p className="eyebrow">{t('settings.about')}</p>
              <p className="mt-2 text-[11.5px] leading-relaxed text-mist/60">{t('settings.aboutBody')}</p>
              <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-[10px] text-mist/45">
                <a
                  href={REPOSITORY_URL}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 hover:text-comic-yellow"
                >
                  {t('settings.version')} {APP_VERSION}
                  <span aria-hidden="true">↗</span>
                </a>
                <span aria-hidden="true">·</span>
                <span>
                  {t('settings.madeBy')}{' '}
                  <a
                    href={GITHUB_URL}
                    target="_blank"
                    rel="noreferrer"
                    className="text-mist/65 hover:text-comic-yellow"
                  >
                    {GITHUB_USER}
                  </a>
                </span>
                <span aria-hidden="true">·</span>
                <a
                  href={REPOSITORY_URL}
                  target="_blank"
                  rel="noreferrer"
                  className="hover:text-comic-yellow"
                >
                  {t('settings.sourceCode')}
                </a>
              </div>
            </div>
          </div>
        </section>
      </div>

      <AudioLibraryModal open={libraryOpen} onClose={() => setLibraryOpen(false)} />

      <Modal
        open={Boolean(pending)}
        onClose={() => setPending(null)}
        title={pending?.title ?? ''}
        description={pending?.body}
        size="sm"
        footer={
          <>
            <button type="button" className="btn btn-ghost" onClick={() => setPending(null)}>
              {t('common.cancel')}
            </button>
            <button
              type="button"
              className="btn btn-danger"
              onClick={() => void pending?.action()}
            >
              {pending?.label}
            </button>
          </>
        }
      >
        <p className="text-[11px] text-mist/50">{t('settings.saved')}</p>
      </Modal>
    </div>
  )
}

function Toggle({
  checked,
  onChange,
  label,
}: {
  checked: boolean
  onChange: (value: boolean) => void
  label: string
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
      className={`relative h-6 w-11 shrink-0 rounded-full border transition-colors ${
        checked ? 'border-cyan-200/40 bg-cyan-300/25' : 'border-line bg-white/[0.04]'
      }`}
    >
      <span
        className={`absolute top-0.5 h-[18px] w-[18px] rounded-full bg-star shadow-sm transition-all ${
          checked ? 'left-[22px]' : 'left-0.5'
        }`}
      />
    </button>
  )
}

function MiniStat({ label, value }: { label: string; value: string }) {
  return (
    <div className="panel-soft min-w-0 px-3 py-2.5">
      <p className="text-[8px] font-bold uppercase leading-tight tracking-[0.1em] text-dim">{label}</p>
      <p className="mt-1 font-display text-[17px] text-star">{value}</p>
    </div>
  )
}
