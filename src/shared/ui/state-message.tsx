import type { ReactNode } from 'react'

import { cn } from '../lib/cn'

/**
 * Общий вид для пустого состояния и состояния ошибки.
 *
 * Один компонент на оба случая намеренно: различаются они только тоном и наличием
 * действия, а расхождение вёрстки между «ничего не найдено» и «не удалось загрузить»
 * читается пользователем как разные части приложения.
 */
export type StateMessageProps = {
  title: string
  description?: ReactNode
  action?: ReactNode
  tone?: 'neutral' | 'danger'
  className?: string
}

export function StateMessage({
  title,
  description,
  action,
  tone = 'neutral',
  className,
}: StateMessageProps) {
  return (
    <div
      role={tone === 'danger' ? 'alert' : undefined}
      className={cn(
        'flex flex-col items-center gap-3 rounded-lg border border-dashed px-6 py-12 text-center',
        tone === 'danger' ? 'border-red-200 bg-red-50/40' : 'border-slate-300 bg-white',
        className,
      )}
    >
      <p className={cn('font-medium', tone === 'danger' ? 'text-red-900' : 'text-slate-900')}>
        {title}
      </p>
      {description !== undefined && (
        <div className="max-w-prose text-sm text-slate-600">{description}</div>
      )}
      {action}
    </div>
  )
}
