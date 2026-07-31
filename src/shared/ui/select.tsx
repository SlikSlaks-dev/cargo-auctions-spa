import type { SelectHTMLAttributes } from 'react'

import { cn } from '../lib/cn'

/**
 * Выпадающий список — нативный `<select>`, а не собственный компонент.
 *
 * Собственный список пришлось бы снабжать клавиатурной навигацией, ролями ARIA
 * и поведением на мобильном, где системный выбор удобнее любого нарисованного.
 * Ради выбора города из десяти значений это несоразмерно.
 */
export type SelectProps = SelectHTMLAttributes<HTMLSelectElement>

export function Select({ className, children, ...rest }: SelectProps) {
  return (
    <select
      className={cn(
        'h-10 w-full rounded-md bg-white px-3 text-sm text-slate-900',
        'ring-1 ring-slate-300 ring-inset',
        'focus-visible:ring-2 focus-visible:ring-slate-900 focus-visible:outline-none',
        'disabled:cursor-not-allowed disabled:bg-slate-50 disabled:text-slate-400',
        className,
      )}
      {...rest}
    >
      {children}
    </select>
  )
}
