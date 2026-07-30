import { cn } from '../lib/cn'

/**
 * Заглушка загрузки. Размер задаётся снаружи: скелет обязан повторять геометрию
 * будущего содержимого, иначе при появлении данных страница дёргается.
 */
export function Skeleton({ className }: { className?: string }) {
  return <span aria-hidden className={cn('block animate-pulse rounded bg-slate-200', className)} />
}
