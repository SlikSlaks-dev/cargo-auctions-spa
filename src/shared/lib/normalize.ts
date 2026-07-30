/**
 * Нормализация «мусорных» значений контракта.
 *
 * Схема в нескольких местах прямо документирует, что отсутствие данных передаётся не
 * через `null`, а через пустую строку или ноль:
 *
 *   BetItem.cancel_reason      — «пустая строка если не отменена»
 *   BetItem.contact_phone      — «пустая строка если не задан»
 *   BetItem.organization_name  — «пустая строка если не задано»
 *   BetItem.run_number         — «0 если не задан»
 *   trading.price.price_per_km — «0 если distance = 0»
 *
 * Без приведения к `null` интерфейс покажет пустые подписи и «0 ₽/км» там, где данных
 * просто нет. Поэтому все такие поля проходят через функции этого модуля до ViewModel.
 */

/** Пустая строка и строка из пробелов — это отсутствие значения. */
export function emptyToNull(value: string | null | undefined): string | null {
  if (value == null) return null
  const trimmed = value.trim()
  return trimmed.length > 0 ? trimmed : null
}

/**
 * Ноль как «нет данных». Применять только к полям, где схема это оговаривает:
 * для цены ставки ноль был бы значащим значением.
 */
export function zeroToNull(value: number | null | undefined): number | null {
  if (value == null) return null
  return value === 0 ? null : value
}

/**
 * Числа-строки из маршрутных точек: вес и объём приходят как «строковое представление
 * с 3 знаками». Допускаются запятая как десятичный разделитель и пробелы в роли
 * разделителя разрядов — реальные бэкенды отдают и такое.
 *
 * Возвращает `null` на всём, что не разобралось, вместо `NaN`: `NaN` протекает
 * в вычисления и всплывает уже в вёрстке.
 */
export function parseDecimal(value: string | number | null | undefined): number | null {
  if (value == null) return null
  if (typeof value === 'number') return Number.isFinite(value) ? value : null

  // `\s` в JS уже покрывает неразрывный и узкий неразрывный пробелы,
  // которыми бэкенды разделяют разряды, — отдельные литералы не нужны.
  const cleaned = value.replace(/\s/g, '').replace(',', '.')

  if (cleaned.length === 0) return null

  const parsed = Number(cleaned)
  return Number.isFinite(parsed) ? parsed : null
}

/** Сумма с пропуском отсутствующих значений. `null`, если слагаемых не осталось. */
export function sumNullable(values: readonly (number | null | undefined)[]): number | null {
  const present = values.filter((value): value is number => value != null)
  return present.length > 0 ? present.reduce((total, value) => total + value, 0) : null
}
