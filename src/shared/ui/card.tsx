import type { ReactNode } from 'react'

import { cn } from '../lib/cn'

/**
 * Блок содержимого с заголовком.
 *
 * Детальная страница состоит из семи таких блоков, и заголовок у каждого — `<h2>`:
 * иначе экран читается скринридером как одна сплошная простыня без структуры.
 * Действие в углу (`action`) нужно блокам, у которых есть переключатель — например,
 * «показать отменённые ставки».
 */
export type CardProps = {
  title?: string
  action?: ReactNode
  className?: string
  bodyClassName?: string
  children: ReactNode
}

export function Card({ title, action, className, bodyClassName, children }: CardProps) {
  return (
    <section className={cn('rounded-lg border border-slate-200 bg-white', className)}>
      {(title !== undefined || action !== undefined) && (
        <header className="flex items-center justify-between gap-3 border-b border-slate-100 px-4 py-3">
          {title !== undefined && <h2 className="text-sm font-semibold text-slate-900">{title}</h2>}
          {action}
        </header>
      )}
      <div className={cn('p-4', bodyClassName)}>{children}</div>
    </section>
  )
}
