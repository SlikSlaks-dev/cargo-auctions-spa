import type { ReactNode } from 'react'

import { cn } from '../lib/cn'
import { EM_DASH } from '../lib/format'

/**
 * Пары «подпись — значение». Основной способ показать данные контракта: их много,
 * они разнородные, и почти каждое поле может отсутствовать.
 *
 * Разметка — `<dl>`, а не сетка из `<div>`: связь подписи и значения тогда существует
 * не только визуально. Отсутствующее значение показывается прочерком, а не прячется:
 * пропавшая строка выглядит как забытое поле, а прочерк — как «данных нет».
 */
export function DataList({ className, children }: { className?: string; children: ReactNode }) {
  return (
    <dl className={cn('grid grid-cols-1 gap-x-6 gap-y-3 sm:grid-cols-2', className)}>{children}</dl>
  )
}

export type DataRowProps = {
  label: string
  /** `undefined` и `null` показываются прочерком — это одно и то же «нет данных». */
  children?: ReactNode
  /** Занять всю ширину: длинные значения вроде условий оплаты. */
  wide?: boolean
  className?: string
}

export function DataRow({ label, children, wide = false, className }: DataRowProps) {
  const isEmpty = children === undefined || children === null || children === ''

  return (
    <div className={cn('min-w-0', wide && 'sm:col-span-2', className)}>
      <dt className="text-xs text-slate-500">{label}</dt>
      <dd className={cn('text-sm', isEmpty ? 'text-slate-400' : 'text-slate-900')}>
        {isEmpty ? EM_DASH : children}
      </dd>
    </div>
  )
}
