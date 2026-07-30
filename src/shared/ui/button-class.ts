import { cn } from '../lib/cn'

export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger'
export type ButtonSize = 'sm' | 'md'

const VARIANT_CLASS: Record<ButtonVariant, string> = {
  primary: 'bg-slate-900 text-white hover:bg-slate-700 focus-visible:outline-slate-900',
  secondary:
    'bg-white text-slate-900 ring-1 ring-slate-300 ring-inset hover:bg-slate-50 focus-visible:outline-slate-900',
  ghost: 'text-slate-700 hover:bg-slate-100 focus-visible:outline-slate-400',
  danger: 'bg-red-600 text-white hover:bg-red-500 focus-visible:outline-red-600',
}

const SIZE_CLASS: Record<ButtonSize, string> = {
  sm: 'h-8 px-3 text-sm',
  md: 'h-10 px-4 text-sm',
}

/**
 * Классы кнопки отдельно от компонента.
 *
 * Нужны ссылкам, оформленным как кнопка: `<Link>` внутри `<button>` — невалидная
 * разметка, и с клавиатуры такая пара ведёт себя непредсказуемо. Отдельный файл —
 * требование react-refresh: модуль с компонентом не должен экспортировать ничего,
 * кроме компонентов, иначе ломается горячая перезагрузка.
 */
export function buttonClassName(options?: {
  variant?: ButtonVariant
  size?: ButtonSize
  className?: string
}): string {
  return cn(
    'inline-flex items-center justify-center gap-2 rounded-md font-medium transition-colors',
    'focus-visible:outline-2 focus-visible:outline-offset-2',
    'disabled:cursor-not-allowed disabled:opacity-50 aria-disabled:cursor-not-allowed aria-disabled:opacity-50',
    VARIANT_CLASS[options?.variant ?? 'primary'],
    SIZE_CLASS[options?.size ?? 'md'],
    options?.className,
  )
}
