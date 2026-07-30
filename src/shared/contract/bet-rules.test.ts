import { describe, expect, it } from 'vitest'

import { checkBetPrice, suggestBetPrice, type BetBounds } from './bet-rules'
import type { AuctionType } from './enums'

function bounds(overrides: Partial<BetBounds> = {}): BetBounds {
  return {
    aucType: 'Request',
    current: null,
    available: null,
    min: null,
    max: null,
    step: null,
    ...overrides,
  }
}

describe('грубые проверки, общие для всех типов', () => {
  it('нечисловое значение отвергается', () => {
    expect(checkBetPrice(Number.NaN, bounds())).toBe('not_finite')
    expect(checkBetPrice(Number.POSITIVE_INFINITY, bounds())).toBe('not_finite')
  })

  it('ноль и отрицательные отвергаются', () => {
    // Единственное требование к цене, записанное в контракте, — в описании поля: «> 0».
    expect(checkBetPrice(0, bounds())).toBe('not_positive')
    expect(checkBetPrice(-1, bounds())).toBe('not_positive')
  })

  it('границы применяются независимо от типа аукциона', () => {
    for (const aucType of ['Request', 'Up', 'Down', 'FixPrice', 'Unknown'] as AuctionType[]) {
      expect(checkBetPrice(100, bounds({ aucType, min: 200 }))).toBe('below_min')
      expect(checkBetPrice(900, bounds({ aucType, max: 800 }))).toBe('above_max')
    }
  })

  it('значение ровно на границе допустимо', () => {
    expect(checkBetPrice(200, bounds({ min: 200 }))).toBeNull()
    expect(checkBetPrice(800, bounds({ max: 800 }))).toBeNull()
  })
})

describe('аукцион на повышение', () => {
  const up = bounds({ aucType: 'Up', current: 10_000, step: 500 })

  it('требует рост минимум на шаг', () => {
    expect(checkBetPrice(10_500, up)).toBeNull()
    expect(checkBetPrice(10_000, up)).toBe('must_increase')
    expect(checkBetPrice(9_500, up)).toBe('must_increase')
  })

  it('принимает несколько шагов', () => {
    expect(checkBetPrice(11_000, up)).toBeNull()
    expect(checkBetPrice(12_500, up)).toBeNull()
  })

  it('отвергает нецелое число шагов', () => {
    expect(checkBetPrice(10_700, up)).toBe('step_mismatch')
  })

  it('без шага достаточно любого превышения', () => {
    const withoutStep = bounds({ aucType: 'Up', current: 10_000, step: null })
    expect(checkBetPrice(10_001, withoutStep)).toBeNull()
    expect(checkBetPrice(10_000, withoutStep)).toBeNull()
    expect(checkBetPrice(9_999, withoutStep)).toBe('must_increase')
  })

  it('без текущей цены направление не проверяется', () => {
    // Контракт допускает `current: null`. Блокировать ставку из-за отсутствия данных,
    // которых бэкенд имеет право не прислать, нельзя.
    expect(checkBetPrice(10_000, bounds({ aucType: 'Up', current: null, step: 500 }))).toBeNull()
  })
})

describe('аукцион на понижение', () => {
  const down = bounds({ aucType: 'Down', current: 10_000, step: 500 })

  it('требует снижение минимум на шаг', () => {
    expect(checkBetPrice(9_500, down)).toBeNull()
    expect(checkBetPrice(10_000, down)).toBe('must_decrease')
    expect(checkBetPrice(10_500, down)).toBe('must_decrease')
  })

  it('принимает несколько шагов', () => {
    expect(checkBetPrice(9_000, down)).toBeNull()
    expect(checkBetPrice(8_500, down)).toBeNull()
  })

  it('отвергает нецелое число шагов', () => {
    expect(checkBetPrice(9_300, down)).toBe('step_mismatch')
  })

  it('нижняя граница не даёт уйти в ноль', () => {
    const withMin = bounds({ aucType: 'Down', current: 10_000, step: 500, min: 9_000 })
    expect(checkBetPrice(9_000, withMin)).toBeNull()
    expect(checkBetPrice(8_500, withMin)).toBe('below_min')
  })
})

describe('фиксированная цена', () => {
  it('требует ровно доступную цену', () => {
    const fixed = bounds({ aucType: 'FixPrice', current: 10_000, available: 12_000 })
    expect(checkBetPrice(12_000, fixed)).toBeNull()
    expect(checkBetPrice(10_000, fixed)).toBe('must_equal_fixed')
  })

  it('при отсутствии доступной цены сверяется с текущей', () => {
    const fixed = bounds({ aucType: 'FixPrice', current: 10_000, available: null })
    expect(checkBetPrice(10_000, fixed)).toBeNull()
    expect(checkBetPrice(10_001, fixed)).toBe('must_equal_fixed')
  })

  it('без обеих цен ограничения нет', () => {
    expect(checkBetPrice(777, bounds({ aucType: 'FixPrice' }))).toBeNull()
  })
})

describe('заявочный и неизвестный тип', () => {
  it('направление не ограничивают', () => {
    for (const aucType of ['Request', 'Unknown'] as AuctionType[]) {
      const any = bounds({ aucType, current: 10_000, step: 500 })
      expect(checkBetPrice(9_000, any)).toBeNull()
      expect(checkBetPrice(10_000, any)).toBeNull()
      expect(checkBetPrice(11_000, any)).toBeNull()
      expect(checkBetPrice(10_123, any)).toBeNull()
    }
  })
})

describe('дробные шаги', () => {
  it('не ломаются на погрешности двоичных дробей', () => {
    // 0.1 + 0.2 !== 0.3 — без допуска корректная ставка была бы отвергнута.
    const perKm = bounds({ aucType: 'Up', current: 0.1, step: 0.2 })
    expect(checkBetPrice(0.30000000000000004, perKm)).toBeNull()
    expect(checkBetPrice(0.3, perKm)).toBeNull()
  })
})

describe('подсказка по ближайшей допустимой цене', () => {
  it('доступная цена имеет приоритет над вычислением', () => {
    expect(suggestBetPrice(bounds({ aucType: 'Up', current: 10_000, available: 11_111 }))).toBe(
      11_111,
    )
  })

  it('на повышение и понижение считается от текущей цены и шага', () => {
    expect(suggestBetPrice(bounds({ aucType: 'Up', current: 10_000, step: 500 }))).toBe(10_500)
    expect(suggestBetPrice(bounds({ aucType: 'Down', current: 10_000, step: 500 }))).toBe(9_500)
  })

  it('для заявочного предлагает минимум, если он задан', () => {
    expect(suggestBetPrice(bounds({ aucType: 'Request', current: 10_000, min: 8_000 }))).toBe(8_000)
  })

  it('без данных возвращает null, а не выдуманное число', () => {
    expect(suggestBetPrice(bounds({ aucType: 'Up' }))).toBeNull()
  })

  it('предложенная цена всегда проходит собственную проверку', () => {
    const cases: BetBounds[] = [
      bounds({ aucType: 'Up', current: 10_000, step: 500 }),
      bounds({ aucType: 'Down', current: 10_000, step: 500, min: 5_000 }),
      bounds({ aucType: 'FixPrice', current: 10_000, available: 12_000 }),
      bounds({ aucType: 'Request', current: 10_000, min: 8_000, max: 20_000 }),
    ]

    for (const candidate of cases) {
      const suggested = suggestBetPrice(candidate)
      expect(suggested).not.toBeNull()
      expect(checkBetPrice(suggested ?? 0, candidate)).toBeNull()
    }
  })
})
