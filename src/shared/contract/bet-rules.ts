import type { AuctionType } from './enums'

/**
 * Правила допустимой ставки.
 *
 * Это единственное место, где живёт допущение о направлении торгов — контракт его
 * не кодирует ни одним полем. Названия типов аукциона говорят «на повышение» и
 * «на понижение», но формального правила валидации из них не выводится: `min`, `max`
 * и `step` в `AuctionShowTradingPrice` все nullable, а описаний у них нет вовсе.
 *
 * Модуль лежит в `shared/contract`, а не в слое фичи, сознательно: правила нужны
 * и форме ставки, и MSW-моку, который обязан отвечать 422 на недопустимую цену.
 * Держать их в двух местах означало бы гарантированное расхождение при первой правке,
 * а правка ожидается — вопрос отправлен команде.
 *
 * Принятые допущения:
 *   Up        — цена должна вырасти минимум на шаг
 *   Down      — цена должна упасть минимум на шаг
 *   FixPrice  — цена равна доступной (или текущей, если доступной нет)
 *   Request   — направление не ограничено, достаточно попасть в min/max
 *   Unknown   — как Request: неизвестный тип не повод блокировать ставку
 *
 * Границы `min` и `max` применяются всегда, когда заданы, независимо от типа.
 */

export type BetBounds = {
  aucType: AuctionType
  current: number | null
  available: number | null
  min: number | null
  max: number | null
  step: number | null
}

export type BetViolation =
  | 'not_finite'
  | 'not_positive'
  | 'below_min'
  | 'above_max'
  | 'must_increase'
  | 'must_decrease'
  | 'must_equal_fixed'
  | 'step_mismatch'

/**
 * Допуск для сравнения дробных цен. Шаг ставки может быть нецелым (например, 0.5 ₽/км),
 * а `0.1 + 0.2 !== 0.3` — без допуска валидация отвергала бы корректные значения.
 */
const EPSILON = 1e-6

function isCloseTo(value: number, target: number): boolean {
  return Math.abs(value - target) <= EPSILON
}

function isMultipleOf(value: number, step: number): boolean {
  if (step <= 0) return true
  const ratio = value / step
  return isCloseTo(ratio, Math.round(ratio))
}

/**
 * Проверяет цену против границ. Возвращает код нарушения или `null`, если цена годится.
 * Порядок проверок задаёт приоритет сообщения в форме: сначала грубые ошибки, потом
 * направление торгов, потом кратность шагу.
 */
export function checkBetPrice(price: number, bounds: BetBounds): BetViolation | null {
  if (!Number.isFinite(price)) return 'not_finite'
  if (price <= 0) return 'not_positive'

  if (bounds.min !== null && price < bounds.min && !isCloseTo(price, bounds.min)) return 'below_min'
  if (bounds.max !== null && price > bounds.max && !isCloseTo(price, bounds.max)) return 'above_max'

  const step = bounds.step ?? 0
  const current = bounds.current

  switch (bounds.aucType) {
    case 'Up': {
      if (current === null) break
      const required = current + step
      if (price < required && !isCloseTo(price, required)) return 'must_increase'
      if (step > 0 && !isMultipleOf(price - current, step)) return 'step_mismatch'
      break
    }
    case 'Down': {
      if (current === null) break
      const required = current - step
      if (price > required && !isCloseTo(price, required)) return 'must_decrease'
      if (step > 0 && !isMultipleOf(current - price, step)) return 'step_mismatch'
      break
    }
    case 'FixPrice': {
      const fixed = bounds.available ?? current
      if (fixed !== null && !isCloseTo(price, fixed)) return 'must_equal_fixed'
      break
    }
    case 'Request':
    case 'Unknown':
      break
  }

  return null
}

/** Человекочитаемые сообщения — используются и в подсказке формы, и в ответе 422. */
export const BET_VIOLATION_MESSAGE = {
  not_finite: 'Введите число',
  not_positive: 'Цена должна быть больше нуля',
  below_min: 'Цена ниже минимально допустимой',
  above_max: 'Цена выше максимально допустимой',
  must_increase: 'В аукционе на повышение ставка должна быть выше текущей цены на шаг',
  must_decrease: 'В аукционе на понижение ставка должна быть ниже текущей цены на шаг',
  must_equal_fixed: 'В аукционе с фиксированной ценой ставка равна доступной цене',
  step_mismatch: 'Цена должна отличаться от текущей на целое число шагов',
} satisfies Record<BetViolation, string>

/**
 * Ближайшая допустимая ставка — то, что показывается в подсказке под полем.
 * `null`, если из имеющихся данных вычислить нечего.
 */
export function suggestBetPrice(bounds: BetBounds): number | null {
  if (bounds.available !== null) return bounds.available
  if (bounds.current === null) return bounds.min

  const step = bounds.step ?? 0

  switch (bounds.aucType) {
    case 'Up':
      return bounds.current + step
    case 'Down':
      return bounds.current - step
    case 'FixPrice':
      return bounds.current
    case 'Request':
    case 'Unknown':
      return bounds.min ?? bounds.current
  }
}
