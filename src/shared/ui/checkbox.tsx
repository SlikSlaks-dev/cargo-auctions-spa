import type { InputHTMLAttributes, ReactNode } from 'react'

import { cn } from '../lib/cn'

/**
 * Флажок с подписью. Подпись всегда обёрнута вокруг поля, а не связана через `for`:
 * так область нажатия включает текст без дополнительного идентификатора у каждого
 * флажка, а их в панели фильтров два десятка.
 */
export type CheckboxProps = Omit<InputHTMLAttributes<HTMLInputElement>, 'type'> & {
  label: ReactNode
}

export function Checkbox({ label, className, ...rest }: CheckboxProps) {
  return (
    <label
      className={cn(
        'flex cursor-pointer items-center gap-2 text-sm text-slate-700 select-none',
        rest.disabled === true && 'cursor-not-allowed text-slate-400',
        className,
      )}
    >
      <input
        type="checkbox"
        className="size-4 shrink-0 rounded border-slate-300 text-slate-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-900"
        {...rest}
      />
      {label}
    </label>
  )
}

/**
 * Тот же флажок, нарисованный «таблеткой». Нужен группам с коротким набором значений
 * — тип аукциона, статус: квадратики в столбик занимают вчетверо больше места, а на
 * мобильном фильтры и так не помещаются на экран.
 *
 * Именно флажок, а не кнопка с `aria-pressed`: значения множественные, состояние
 * читается скринридером как «установлен / снят», и форма отправляется штатно.
 */
export function ToggleChip({ label, className, ...rest }: CheckboxProps) {
  return (
    <label
      className={cn(
        'inline-flex cursor-pointer items-center rounded-full px-3 py-1 text-sm select-none',
        'ring-1 ring-slate-300 transition-colors ring-inset',
        'has-checked:bg-slate-900 has-checked:text-white has-checked:ring-slate-900',
        'has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-slate-900',
        'not-has-checked:hover:bg-slate-50',
        className,
      )}
    >
      <input type="checkbox" className="sr-only" {...rest} />
      {label}
    </label>
  )
}
