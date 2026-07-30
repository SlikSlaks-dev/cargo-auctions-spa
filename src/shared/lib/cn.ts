import { clsx, type ClassValue } from 'clsx'
import { twMerge } from 'tailwind-merge'

/**
 * Склеивает классы и разрешает конфликты Tailwind в пользу последнего значения.
 * Нужен везде, где у компонента есть базовые классы и внешний `className`.
 */
export function cn(...inputs: ClassValue[]): string {
  return twMerge(clsx(inputs))
}
