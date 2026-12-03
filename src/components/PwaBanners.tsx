import { useEffect, useState } from 'react'
import { registerSW } from 'virtual:pwa-register'
import { RefreshCw, WifiOff, X } from 'lucide-react'
import { useI18n } from '@/i18n'
import { notify } from '@/store/toast'

let updateServiceWorker: ((reloadPage?: boolean) => Promise<void>) | null = null
let registrationStarted = false

export function PwaBanners() {
  const { t } = useI18n()
  const [needRefresh, setNeedRefresh] = useState(false)
  const [dismissed, setDismissed] = useState(false)
  const [online, setOnline] = useState(() => navigator.onLine)

  useEffect(() => {
    if (registrationStarted) return
    registrationStarted = true
    updateServiceWorker = registerSW({
      immediate: true,
      onNeedRefresh() {
        setNeedRefresh(true)
      },
      onOfflineReady() {
        notify(t('pwa.offlineReady'), 'success')
      },
      onRegisteredSW(_url, registration) {
        if (registration) {
          window.setInterval(() => void registration.update(), 60 * 60 * 1000)
        }
      },
    })
    // Registration is intentionally once per page load; copy is read at that moment.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    const onOnline = () => setOnline(true)
    const onOffline = () => setOnline(false)
    window.addEventListener('online', onOnline)
    window.addEventListener('offline', onOffline)
    return () => {
      window.removeEventListener('online', onOnline)
      window.removeEventListener('offline', onOffline)
    }
  }, [])

  return (
    <>
      {!online && (
        // In-flow, right under the sticky header: it pushes the page down
        // instead of covering the title (and the Watcher's flex column
        // simply shrinks by one row).
        <div className="-mx-3 mb-3 flex items-center justify-center gap-2 border-b border-amber-300/15 bg-[rgba(30,20,8,0.9)] px-4 py-2 text-[11px] font-medium tracking-wide text-amber-100 sm:-mx-5 lg:-mx-7">
          <WifiOff size={13} />
          {t('errors.offline')}
        </div>
      )}

      {needRefresh && !dismissed && (
        <div className="panel fixed inset-x-4 top-20 z-[75] mx-auto flex max-w-md items-start gap-3 rounded-2xl border-cyan-300/25 p-4 sm:right-6 sm:left-auto sm:mx-0">
          <RefreshCw size={16} className="mt-0.5 text-cyan-200" />
          <div className="min-w-0 flex-1">
            <p className="text-[13px] leading-snug text-star">{t('pwa.updateReady')}</p>
            <button
              type="button"
              className="btn btn-primary btn-sm mt-3"
              onClick={() => void updateServiceWorker?.(true)}
            >
              {t('pwa.reload')}
            </button>
          </div>
          <button
            type="button"
            className="icon-btn -mr-2 -mt-1 h-7 w-7"
            onClick={() => setDismissed(true)}
            aria-label={t('pwa.dismiss')}
          >
            <X size={14} />
          </button>
        </div>
      )}
    </>
  )
}
