import type { InputHTMLAttributes } from 'react'

import { cn } from '../lib/cn'

/**
 * Однострочный ввод. Тип не ограничивается: тот же компонент обслуживает текст,
 * число и дату — различаются они только атрибутом, а вид у полей формы обязан
 * совпадать, иначе форма выглядит собранной из кусков.
 *
 * `appearance-none` снимает системную отрисовку `type="date"` в WebKit, где поле
 * иначе не подчиняется заданной высоте.
 */
export type InputProps = InputHTMLAttributes<HTMLInputElement>

export function Input({ className, type = 'text', ...rest }: InputProps) {
  return (
    <input
      type={type}
      className={cn(
        'h-10 w-full appearance-none rounded-md bg-white px-3 text-sm text-slate-900',
        'ring-1 ring-slate-300 ring-inset placeholder:text-slate-400',
        'focus-visible:ring-2 focus-visible:ring-slate-900 focus-visible:outline-none',
        'disabled:cursor-not-allowed disabled:bg-slate-50 disabled:text-slate-400',
        className,
      )}
      {...rest}
    />
  )
}
