import { z } from 'zod'

import {
  BET_VIOLATION_MESSAGE,
  checkBetPrice,
  suggestBetPrice,
  type BetBounds,
} from '@/shared/contract/bet-rules'

/**
 * Схема формы ставки.
 *
 * Собирается **функцией от границ**, а не объявляется константой, и это главное
 * решение этапа: `min`, `max` и `step` в контракте все nullable, а направление торгов
 * зависит от `auc_type` и не кодируется ни одним полем. Константная схема пришлась бы
 * либо на самый слабый вариант («любое положительное число»), либо врала бы про
 * границы, которых у конкретного аукциона нет.
 *
 * Само правило допустимости здесь не живёт — оно в `shared/contract/bet-rules`,
 * потому что тем же правилом отвечает 422 мок. Схема отвечает за две другие вещи:
 * превращение ввода формы в число и перевод кода нарушения в сообщение поля.
 */

export type BetFormValues = { price: string }

/**
 * Ввод формы — строка, а не число: `type="number"` отдаёт `''` при пустом поле,
 * и `z.coerce.number()` превратил бы пустое поле в ноль, то есть в «цена 0»
 * вместо «цена не введена».
 */
export function parsePriceInput(raw: string): number | null {
  const text = raw.trim().replace(/\s/g, '').replace(',', '.')
  if (text.length === 0) return null

  const value = Number(text)
  return Number.isFinite(value) ? value : null
}

export function createBetFormSchema(bounds: BetBounds) {
  return z.object({
    price: z.string().superRefine((raw, ctx) => {
      const value = parsePriceInput(raw)

      if (value === null) {
        ctx.addIssue({
          code: 'custom',
          message: raw.trim().length === 0 ? 'Введите цену' : BET_VIOLATION_MESSAGE.not_finite,
        })
        return
      }

      const violation = checkBetPrice(value, bounds)
      if (violation !== null) {
        ctx.addIssue({ code: 'custom', message: BET_VIOLATION_MESSAGE[violation] })
      }
    }),
  })
}

export type BetFormSchema = ReturnType<typeof createBetFormSchema>

/**
 * Подсказка под полем. Текст строится из тех же границ, что и проверка, — иначе
 * форма подсказывала бы одно, а отвергала другое.
 */
export function describeBounds(bounds: BetBounds): string[] {
  const hints: string[] = []
  const suggested = suggestBetPrice(bounds)

  if (suggested !== null) hints.push(`ближайшая допустимая: ${formatHint(suggested)}`)
  if (bounds.step !== null && bounds.step > 0) hints.push(`шаг: ${formatHint(bounds.step)}`)
  if (bounds.min !== null) hints.push(`не ниже ${formatHint(bounds.min)}`)
  if (bounds.max !== null) hints.push(`не выше ${formatHint(bounds.max)}`)

  return hints
}

const hintFormat = new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 2 })

function formatHint(value: number): string {
  return hintFormat.format(value)
}
