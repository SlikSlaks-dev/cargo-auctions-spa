import { create } from 'zustand'

/**
 * Тосты.
 *
 * Второй и последний случай клиентского стора в проекте — ровно тот «точечный
 * UI-state», под который задание разрешает Zustand. Через контекст это не сделать
 * без лишнего провайдера вокруг всего приложения, а показывать тост нужно из места,
 * которое ничего не знает о разметке: из обработчика мутации.
 *
 * Автоскрытие живёт в сторе, а не в компоненте: тост может быть показан и в момент,
 * когда компонент, вызвавший его, уже размонтирован — например, модалка ставки
 * закрылась сразу после успеха.
 */

export type ToastTone = 'success' | 'error' | 'info'

export type Toast = {
  id: number
  tone: ToastTone
  title: string
  description?: string
  /** Действие в тосте: «Повторить» после сетевой ошибки. */
  action?: { label: string; onClick: () => void }
}

export type ToastInput = Omit<Toast, 'id'> & { durationMs?: number }

const DEFAULT_DURATION_MS = 5000

type ToastState = {
  toasts: Toast[]
  show: (toast: ToastInput) => number
  dismiss: (id: number) => void
  clear: () => void
}

/**
 * Счётчик, а не случайный идентификатор: он же используется в тестах, и `Math.random`
 * сделал бы вывод невоспроизводимым.
 */
let nextId = 0

export const useToastStore = create<ToastState>()((set, get) => ({
  toasts: [],

  show: ({ durationMs = DEFAULT_DURATION_MS, ...toast }) => {
    nextId += 1
    const id = nextId

    set((state) => ({ toasts: [...state.toasts, { ...toast, id }] }))

    if (durationMs > 0) {
      setTimeout(() => {
        get().dismiss(id)
      }, durationMs)
    }

    return id
  },

  dismiss: (id) => {
    set((state) => ({ toasts: state.toasts.filter((toast) => toast.id !== id) }))
  },

  clear: () => {
    set({ toasts: [] })
  },
}))

/** Показ тоста вне компонента — из обработчиков мутаций. */
export function showToast(toast: ToastInput): number {
  return useToastStore.getState().show(toast)
}
