import { useEffect, useRef, type ReactNode } from 'react'

import { Button } from './button'

/**
 * Модальное окно.
 *
 * Написано руками, а не взято из библиотеки: нужны ровно три вещи — закрытие
 * по Esc, закрытие по нажатию на подложку и фокус внутри окна. Нативный `<dialog>`
 * подошёл бы, но его `showModal()` требует императивного вызова из эффекта, и при
 * управлении открытием через маршрут это лишний источник рассинхронизации: окно
 * существует ровно столько, сколько активен вложенный роут.
 *
 * Фокус возвращается на элемент, с которого окно открыли: иначе после закрытия
 * фокус уезжает в начало страницы, и клавиатурный пользователь теряет место.
 */
export type ModalProps = {
  title: string
  onClose: () => void
  children: ReactNode
}

export function Modal({ title, onClose, children }: ModalProps) {
  const panelRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const previouslyFocused = document.activeElement

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose()
    }

    document.addEventListener('keydown', onKeyDown)
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'

    // Если внутри есть автофокусное поле, оно уже забрало фокус — не отбираем.
    if (!panelRef.current?.contains(document.activeElement)) panelRef.current?.focus()

    return () => {
      document.removeEventListener('keydown', onKeyDown)
      document.body.style.overflow = previousOverflow
      if (previouslyFocused instanceof HTMLElement) previouslyFocused.focus()
    }
  }, [onClose])

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center p-0 sm:items-center sm:p-4">
      <button
        type="button"
        aria-label="Закрыть окно"
        className="absolute inset-0 bg-slate-900/40"
        onClick={onClose}
      />
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        tabIndex={-1}
        className="relative w-full max-w-md rounded-t-lg bg-white shadow-xl outline-none sm:rounded-lg"
      >
        <div className="flex items-center justify-between gap-3 border-b border-slate-100 px-4 py-3">
          <h2 className="text-sm font-semibold text-slate-900">{title}</h2>
          <Button variant="ghost" size="sm" onClick={onClose}>
            Закрыть
          </Button>
        </div>
        <div className="p-4">{children}</div>
      </div>
    </div>
  )
}
