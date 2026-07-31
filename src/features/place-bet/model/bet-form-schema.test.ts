import { describe, expect, it } from 'vitest'

import type { BetBounds } from '@/shared/contract/bet-rules'

import { createBetFormSchema, describeBounds, parsePriceInput } from './bet-form-schema'

/**
 * Схема формы ставки — главный кандидат в юнит-тесты по плану: она собирается
 * функцией от DTO, а все границы в контракте nullable. Проверяются все четыре типа
 * аукциона и все комбинации отсутствующих границ.
 */

function bounds(overrides: Partial<BetBounds> = {}): BetBounds {
  return {
    aucType: 'Up',
    current: 100_000,
    available: null,
    min: null,
    max: null,
    step: 1_000,
    ...overrides,
  }
}

function check(value: string, over: Partial<BetBounds> = {}): string | null {
  const result = createBetFormSchema(bounds(over)).safeParse({ price: value })
  return result.success ? null : (result.error.issues[0]?.message ?? 'ошибка без сообщения')
}

describe('разбор ввода цены', () => {
  it('принимает запятую, пробелы-разделители и обычное число', () => {
    expect(parsePriceInput('101 000')).toBe(101_000)
    expect(parsePriceInput('101000,5')).toBe(101_000.5)
    expect(parsePriceInput('101000.5')).toBe(101_000.5)
  })

  it('пустое поле — это отсутствие цены, а не ноль', () => {
    // `z.coerce.number()` превратил бы '' в 0, то есть в «цена ноль».
    expect(parsePriceInput('')).toBeNull()
    expect(parsePriceInput('   ')).toBeNull()
    expect(parsePriceInput('дорого')).toBeNull()
  })
})

describe('схема ставки: обязательность и знак', () => {
  it('пустое поле сообщает «Введите цену», а не про формат', () => {
    expect(check('')).toBe('Введите цену')
  })

  it('нечисловой ввод сообщает про число', () => {
    expect(check('очень много')).toBe('Введите число')
  })

  it('ноль и отрицательная цена отвергаются', () => {
    expect(check('0', { aucType: 'Request', current: null })).toBe('Цена должна быть больше нуля')
    expect(check('-5', { aucType: 'Request', current: null })).toBe('Цена должна быть больше нуля')
  })
})

describe('схема ставки: направление торгов', () => {
  it('на повышение цена обязана вырасти минимум на шаг', () => {
    expect(check('101000')).toBeNull()
    expect(check('100500')).toContain('выше текущей цены на шаг')
    expect(check('99000')).toContain('выше текущей цены на шаг')
  })

  it('на понижение цена обязана упасть минимум на шаг', () => {
    const down = { aucType: 'Down' } as const

    expect(check('99000', down)).toBeNull()
    expect(check('101000', down)).toContain('ниже текущей цены на шаг')
  })

  it('при фиксированной цене принимается только доступная', () => {
    const fix = { aucType: 'FixPrice', available: 120_000 } as const

    expect(check('120000', fix)).toBeNull()
    expect(check('119000', fix)).toContain('равна доступной цене')
  })

  it('заявочный аукцион не ограничивает направление', () => {
    const request = { aucType: 'Request' } as const

    expect(check('1', request)).toBeNull()
    expect(check('999999', request)).toBeNull()
  })

  it('неизвестный тип не блокирует ставку', () => {
    // Отказать из-за незнакомого значения enum значило бы сломать торги
    // на расширении контракта.
    expect(check('1000', { aucType: 'Unknown' })).toBeNull()
  })
})

describe('схема ставки: nullable-границы', () => {
  it('без текущей цены направление не проверяется', () => {
    expect(check('50', { current: null })).toBeNull()
  })

  it('без шага достаточно превысить текущую цену', () => {
    expect(check('100001', { step: null })).toBeNull()
    expect(check('99999', { step: null })).toContain('выше текущей цены')
  })

  it('минимум и максимум применяются независимо от типа', () => {
    expect(check('50', { aucType: 'Request', current: null, min: 100 })).toContain(
      'ниже минимально',
    )
    expect(check('500', { aucType: 'Request', current: null, max: 100 })).toContain(
      'выше максимально',
    )
  })

  it('все границы null — принимается любая цена больше нуля', () => {
    const empty = { aucType: 'Request', current: null, min: null, max: null, step: null } as const

    expect(check('1', empty)).toBeNull()
    expect(check('0', empty)).toBe('Цена должна быть больше нуля')
  })

  it('нарушение кратности шагу сообщается отдельно от направления', () => {
    // Цена выше текущей и выше шага, но не на целое число шагов.
    expect(check('101500')).toContain('целое число шагов')
  })
})

describe('подсказка под полем', () => {
  it('строится из тех же границ, что и проверка', () => {
    const hints = describeBounds(bounds({ min: 90_000, max: 200_000 }))
    // Разряды разделены неразрывным пробелом, а какой именно из них подставит ICU —
    // деталь окружения, поэтому сравнение идёт по строке без пробелов вообще.
    const text = hints.join(' ').replace(/\s/gu, '')

    expect(text).toContain('101000')
    expect(text).toContain('шаг')
    expect(text).toContain('90000')
    expect(text).toContain('200000')
  })

  it('без границ подсказывать нечего', () => {
    const hints = describeBounds(
      bounds({ aucType: 'Request', current: null, min: null, max: null, step: null }),
    )

    expect(hints).toEqual([])
  })
})
