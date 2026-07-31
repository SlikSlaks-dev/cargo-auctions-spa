import type { ReactNode } from 'react'

import { cn } from '../lib/cn'

/**
 * Поле формы: подпись, само поле и подсказка под ним.
 *
 * Подпись связана с полем идентификатором, а не обёрткой: внутри может стоять пара
 * полей (цена «от» и «до»), и обёртка `<label>` вокруг двух полей связывает подпись
 * только с первым.
 */
export type FieldProps = {
  label: string
  htmlFor?: string
  hint?: ReactNode
  className?: string
  children: ReactNode
}

export function Field({ label, htmlFor, hint, className, children }: FieldProps) {
  return (
    <div className={cn('space-y-1.5', className)}>
      <label htmlFor={htmlFor} className="block text-xs font-medium text-slate-600">
        {label}
      </label>
      {children}
      {hint !== undefined && <p className="text-xs text-slate-500">{hint}</p>}
    </div>
  )
}

/**
 * Группа связанных переключателей. `<fieldset>` с `<legend>`, а не `div` с подписью:
 * иначе скринридер читает флажки как несвязанный набор и не сообщает, к чему они
 * относятся.
 */
export function FieldGroup({
  label,
  className,
  children,
}: {
  label: string
  className?: string
  children: ReactNode
}) {
  return (
    <fieldset className={cn('space-y-1.5', className)}>
      <legend className="mb-1.5 text-xs font-medium text-slate-600">{label}</legend>
      {children}
    </fieldset>
  )
}
