import { cn } from '../lib/cn'
import { useToastStore, type ToastTone } from '../lib/toast-store'

import { Button } from './button'

/**
 * Место вывода тостов. Один на приложение, монтируется провайдерами.
 *
 * Контейнер объявлен `aria-live="polite"` и существует всегда, даже пустым: если
 * добавлять его вместе с первым тостом, скринридер не успеет подписаться на изменения
 * и сообщение не прозвучит.
 */

const TONE_CLASS: Record<ToastTone, string> = {
  success: 'border-emerald-200 bg-emerald-50 text-emerald-900',
  error: 'border-red-200 bg-red-50 text-red-900',
  info: 'border-slate-200 bg-white text-slate-900',
}

export function ToastViewport() {
  const toasts = useToastStore((state) => state.toasts)
  const dismiss = useToastStore((state) => state.dismiss)

  return (
    <div
      aria-live="polite"
      aria-relevant="additions"
      className="pointer-events-none fixed inset-x-0 bottom-0 z-60 flex flex-col items-center gap-2 p-4 sm:items-end"
    >
      {toasts.map((toast) => (
        <div
          key={toast.id}
          // Ошибка объявляется немедленно: она сообщает, что действие не выполнено.
          role={toast.tone === 'error' ? 'alert' : 'status'}
          className={cn(
            'pointer-events-auto w-full max-w-sm rounded-lg border p-3 shadow-lg',
            TONE_CLASS[toast.tone],
          )}
        >
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="text-sm font-medium">{toast.title}</p>
              {toast.description !== undefined && (
                <p className="mt-0.5 text-sm opacity-80">{toast.description}</p>
              )}
            </div>
            <button
              type="button"
              aria-label="Закрыть уведомление"
              className="shrink-0 rounded px-1 text-lg leading-none opacity-60 hover:opacity-100"
              onClick={() => {
                dismiss(toast.id)
              }}
            >
              ×
            </button>
          </div>

          {toast.action !== undefined && (
            <div className="mt-2">
              <Button
                variant="secondary"
                size="sm"
                onClick={() => {
                  toast.action?.onClick()
                  dismiss(toast.id)
                }}
              >
                {toast.action.label}
              </Button>
            </div>
          )}
        </div>
      ))}
    </div>
  )
}
