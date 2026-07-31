/**
 * Форматирование значений контракта для интерфейса.
 *
 * Общее правило: отсутствие данных — это прочерк, а не ноль и не пустая строка.
 * Контракт кодирует «нет данных» тремя способами — `null`, пустой строкой и нулём, —
 * и все три должны выглядеть одинаково, иначе пользователь читает `0 ₽/км` как цену.
 */

/** Единый прочерк для отсутствующих значений. Тире, а не дефис. */
export const EM_DASH = '—'

/**
 * Неразрывный пробел между числом и единицей измерения. Задан явно: литералом он
 * невидим в коде, и отличить «84 000 ₽» от «84 000 ₽» глазами невозможно — а тесты
 * и вёрстка на этой разнице ломаются.
 */
export const NBSP = '\u00A0'

/**
 * Валюта приходит кодом ISO 4217 numeric: строкой в `payment.currency_code`
 * и числом в `cargo.currency`. Два представления одного и того же — приводим к символу.
 */
const CURRENCY_SYMBOL: Record<string, string> = {
  '643': '₽',
  '840': '$',
  '978': '€',
  '398': '₸',
  '933': 'Br',
  '156': '¥',
}

export function currencySymbol(code: string | number | null | undefined): string {
  if (code == null) return CURRENCY_SYMBOL['643'] ?? '₽'
  return CURRENCY_SYMBOL[String(code)] ?? String(code)
}

const moneyFormat = new Intl.NumberFormat('ru-RU', {
  maximumFractionDigits: 0,
  minimumFractionDigits: 0,
})

const decimalFormat = new Intl.NumberFormat('ru-RU', {
  maximumFractionDigits: 2,
  minimumFractionDigits: 0,
})

/** Цена целыми рублями: копейки в списке аукционов только мешают сравнивать. */
export function formatMoney(
  value: number | null | undefined,
  code?: string | number | null,
): string {
  if (value == null || !Number.isFinite(value)) return EM_DASH
  return `${moneyFormat.format(value)}${NBSP}${currencySymbol(code)}`
}

/**
 * Цена за километр. Ноль здесь означает «расстояние неизвестно» — так записано
 * в контракте, — поэтому показывается прочерком, а не нулём.
 */
export function formatPricePerKm(
  value: number | null | undefined,
  code?: string | number | null,
): string {
  if (value == null || !Number.isFinite(value) || value === 0) return EM_DASH
  return `${decimalFormat.format(value)}${NBSP}${currencySymbol(code)}/км`
}

export function formatWeight(tons: number | null | undefined): string {
  if (tons == null || !Number.isFinite(tons)) return EM_DASH
  return `${decimalFormat.format(tons)}${NBSP}т`
}

export function formatVolume(cubicMeters: number | null | undefined): string {
  if (cubicMeters == null || !Number.isFinite(cubicMeters)) return EM_DASH
  return `${decimalFormat.format(cubicMeters)}${NBSP}м³`
}

/**
 * Габариты одной строкой: «13,6 × 2,45 × 2,7 м». Показываются, только если задан
 * хотя бы один размер; отсутствующие заменяются прочерком внутри строки, потому что
 * «длина не задана» и «длина ноль» — разные вещи, а порядок размеров фиксирован.
 */
export function formatDimensions(
  length: number | null | undefined,
  width: number | null | undefined,
  height: number | null | undefined,
): string {
  const parts = [length, width, height]
  if (parts.every((part) => part == null || !Number.isFinite(part))) return EM_DASH

  const rendered = parts.map((part) =>
    part == null || !Number.isFinite(part) ? EM_DASH : decimalFormat.format(part),
  )
  return `${rendered.join(' × ')}${NBSP}м`
}

export function formatDistance(km: number | null | undefined): string {
  if (km == null || !Number.isFinite(km) || km === 0) return EM_DASH
  return `${moneyFormat.format(km)}${NBSP}км`
}

const dateFormat = new Intl.DateTimeFormat('ru-RU', {
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
})

const dateTimeFormat = new Intl.DateTimeFormat('ru-RU', {
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
})

const shortDateFormat = new Intl.DateTimeFormat('ru-RU', { day: '2-digit', month: 'short' })

function toDate(value: string | null | undefined): Date | null {
  if (value == null || value.length === 0) return null
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? null : date
}

/**
 * Даты в списке приходят без объявленного формата, в детальной — как `date-time`.
 * Разбор одинаковый и терпимый: неразбираемая строка даёт прочерк, а не «Invalid Date».
 */
export function formatDate(value: string | null | undefined): string {
  const date = toDate(value)
  return date === null ? EM_DASH : dateFormat.format(date)
}

export function formatDateTime(value: string | null | undefined): string {
  const date = toDate(value)
  return date === null ? EM_DASH : dateTimeFormat.format(date)
}

export function formatShortDate(value: string | null | undefined): string {
  const date = toDate(value)
  return date === null ? EM_DASH : shortDateFormat.format(date)
}

/** Остаток времени до конца торгов: «2 ч 15 мин», «завершены». */
export function formatTimeLeft(
  stopTime: string | null | undefined,
  now: Date = new Date(),
): string {
  const end = toDate(stopTime)
  if (end === null) return EM_DASH

  const diffMs = end.getTime() - now.getTime()
  if (diffMs <= 0) return 'Торги завершены'

  const minutes = Math.floor(diffMs / 60_000)
  const days = Math.floor(minutes / 1440)
  const hours = Math.floor((minutes % 1440) / 60)
  const restMinutes = minutes % 60

  if (days > 0) return `${days}${NBSP}д ${hours}${NBSP}ч`
  if (hours > 0) return `${hours}${NBSP}ч ${restMinutes}${NBSP}мин`
  return `${restMinutes}${NBSP}мин`
}

/** Пустая строка контракта — это отсутствие значения, а не пустой текст. */
export function formatText(value: string | null | undefined): string {
  const trimmed = value?.trim() ?? ''
  return trimmed.length > 0 ? trimmed : EM_DASH
}

/** ИНН и КПП рядом: «7700000000 / 770001001». КПП может отсутствовать. */
export function formatInnKpp(inn: string | null | undefined, kpp?: string | null): string {
  const innText = inn?.trim() ?? ''
  const kppText = kpp?.trim() ?? ''
  if (innText.length === 0) return EM_DASH
  return kppText.length > 0 ? `${innText} / ${kppText}` : innText
}
