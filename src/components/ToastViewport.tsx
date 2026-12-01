import { AlertTriangle, CheckCircle2, Info, X } from 'lucide-react'
import { useToastStore, type ToastTone } from '@/store/toast'

const icons: Record<ToastTone, typeof Info> = {
  info: Info,
  success: CheckCircle2,
  error: AlertTriangle,
}

const toneClass: Record<ToastTone, string> = {
  info: 'text-cyan-200 border-cyan-300/20',
  success: 'text-emerald-200 border-emerald-300/20',
  error: 'text-rose-200 border-rose-300/25',
}

export function ToastViewport() {
  const toasts = useToastStore((state) => state.toasts)
  const dismiss = useToastStore((state) => state.dismiss)

  return (
    <div className="pointer-events-none fixed inset-x-0 top-4 z-[80] flex flex-col items-center gap-2 px-4 lg:left-[calc(var(--sidebar-width)+1rem)] lg:right-6 lg:items-end">
      {toasts.map((toast) => {
        const Icon = icons[toast.tone]
        return (
          <div
            key={toast.id}
            role="status"
            className={`panel page-enter pointer-events-auto flex w-full max-w-sm items-start gap-3 rounded-2xl border px-4 py-3 text-sm shadow-2xl ${toneClass[toast.tone]}`}
          >
            <Icon size={16} className="mt-0.5 shrink-0" />
            <p className="flex-1 text-[13px] leading-snug text-star/90">{toast.message}</p>
            <button
              type="button"
              onClick={() => dismiss(toast.id)}
              className="icon-btn -mr-2 -mt-1 h-7 w-7 shrink-0"
              aria-label="Dismiss"
            >
              <X size={14} />
            </button>
          </div>
        )
      })}
    </div>
  )
}
