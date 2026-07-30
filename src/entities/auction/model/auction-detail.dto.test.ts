import { describe, expect, it } from 'vitest'

import type { components } from '@/shared/contract/generated'
import type { Assignable, Expect } from '@/shared/lib/type-assert'

import { auctionDetailResponseSchema, type AuctionDetailDto } from './auction-detail.dto'

type Schemas = components['schemas']

export type _DetailAcceptsContract = Expect<
  Assignable<Schemas['AuctionShowResponse'], AuctionDetailDto>
>

/**
 * Минимальный ответ, проходящий строгий корень: девять обязательных полей.
 * Тип возврата — `Record<string, unknown>`, чтобы тесты могли и удалять ключи,
 * и раскладывать объект без приведений типа.
 */
function minimalDetail(): Record<string, unknown> {
  return {
    main: {},
    organizer: {},
    contacts: [],
    cargo: {},
    trading: {},
    payment: {},
    assembly: {},
    routes: [],
    admitted_organizations: [],
  }
}

describe('разбор детальной: строгий корень', () => {
  it('минимальный ответ с девятью обязательными полями проходит', () => {
    expect(auctionDetailResponseSchema.parse(minimalDetail())).toBeTruthy()
  })

  it('отсутствие любого обязательного поля корня — ошибка разбора, а не «данных нет»', () => {
    const required = [
      'main',
      'organizer',
      'contacts',
      'cargo',
      'trading',
      'payment',
      'assembly',
      'routes',
      'admitted_organizations',
    ] as const

    for (const field of required) {
      const payload = minimalDetail()
      delete payload[field]
      const result = auctionDetailResponseSchema.safeParse(payload)
      expect(result.success, `поле ${field} должно быть обязательным`).toBe(false)
    }
  })

  it('поля внутри вложенных объектов остаются опциональными', () => {
    // `required` контракт объявляет только у корня — внутри `main`, `trading` и прочих
    // его нет ни у одного поля.
    const parsed = auctionDetailResponseSchema.parse(minimalDetail())
    expect(parsed.main).toEqual({})
    expect(parsed.trading).toEqual({})
  })

  it('hide_bets_history в корне необязателен', () => {
    const parsed = auctionDetailResponseSchema.parse(minimalDetail())
    expect(parsed.hide_bets_history).toBeUndefined()
  })
})

describe('разбор детальной: дублирование hide_bets_history', () => {
  it('поле принимается и в корне, и в trading независимо', () => {
    // Контракт объявляет его дважды и не задаёт приоритет. Разбор сохраняет оба
    // значения как есть; правило «скрываем, если истинно хотя бы одно» — в маппере.
    const parsed = auctionDetailResponseSchema.parse({
      ...minimalDetail(),
      hide_bets_history: false,
      trading: { hide_bets_history: true },
    })

    expect(parsed.hide_bets_history).toBe(false)
    expect(parsed.trading.hide_bets_history).toBe(true)
  })
})

describe('разбор детальной: ценовой блок', () => {
  it('все двенадцать nullable-полей допускают null одновременно', () => {
    const parsed = auctionDetailResponseSchema.parse({
      ...minimalDetail(),
      trading: {
        price: {
          start: null,
          start_no_vat: null,
          current: null,
          current_no_vat: null,
          available: null,
          available_no_vat: null,
          min: null,
          min_no_vat: null,
          max: null,
          max_no_vat: null,
          step: null,
          step_no_vat: null,
          price_per_km: 0,
        },
      },
    })

    expect(parsed.trading.price?.min).toBeNull()
    expect(parsed.trading.price?.step).toBeNull()
    // Ноль здесь означает «distance = 0», то есть отсутствие данных.
    expect(parsed.trading.price?.price_per_km).toBe(0)
  })
})

describe('разбор детальной: маршрут и груз', () => {
  it('вес и объём точки маршрута приходят строками и такими и остаются', () => {
    // Приведение к числам — задача маппера: на уровне разбора важно не потерять,
    // что именно прислал бэкенд.
    const parsed = auctionDetailResponseSchema.parse({
      ...minimalDetail(),
      routes: [
        {
          row_num: 1,
          op_type: 'Loading',
          cargo: { name: 'Комплектующие', weight: '18.500', volume: '60.000' },
        },
      ],
    })

    expect(parsed.routes[0]?.cargo?.weight).toBe('18.500')
    expect(typeof parsed.routes[0]?.cargo?.volume).toBe('string')
  })

  it('незнакомый тип операции сводится к Unknown', () => {
    const parsed = auctionDetailResponseSchema.parse({
      ...minimalDetail(),
      routes: [{ row_num: 1, op_type: 'Transshipment' }],
    })

    expect(parsed.routes[0]?.op_type).toBe('Unknown')
  })

  it('цена груза — строка, а валюта в cargo — число', () => {
    const parsed = auctionDetailResponseSchema.parse({
      ...minimalDetail(),
      cargo: { price: '150000', currency: 643 },
      payment: { currency_code: '643' },
    })

    expect(parsed.cargo.price).toBe('150000')
    expect(parsed.cargo.currency).toBe(643)
    expect(parsed.payment.currency_code).toBe('643')
  })
})

describe('разбор детальной: контакты', () => {
  it('все поля контакта допускают null', () => {
    const parsed = auctionDetailResponseSchema.parse({
      ...minimalDetail(),
      contacts: [{ name: null, phone: null, work_phone: null, uid: null, email: null }],
    })

    expect(parsed.contacts[0]).toEqual({
      name: null,
      phone: null,
      work_phone: null,
      uid: null,
      email: null,
    })
  })

  it('пустой список контактов допустим', () => {
    const parsed = auctionDetailResponseSchema.parse(minimalDetail())
    expect(parsed.contacts).toEqual([])
  })
})

describe('разбор детальной: параметры торгов', () => {
  it('недокументированные настройки принимаются как nullable-числа', () => {
    const parsed = auctionDetailResponseSchema.parse({
      ...minimalDetail(),
      trading: {
        settings: {
          prolong_after_bet: 10,
          winner_confirm: 1,
          winner_counter_mode: null,
          transmission_time_in: 24,
          coefficient: 10,
        },
      },
    })

    expect(parsed.trading.settings?.prolong_after_bet).toBe(10)
    expect(parsed.trading.settings?.winner_counter_mode).toBeNull()
  })

  it('delay_type допускает null, потому что сам enum объявлен nullable', () => {
    const parsed = auctionDetailResponseSchema.parse({
      ...minimalDetail(),
      payment: { delay: 30, delay_type: null },
    })

    expect(parsed.payment.delay_type).toBeNull()
  })
})

describe('разбор детальной: nullable, объявленный на уровне схемы', () => {
  it('cargo.car допускает null', () => {
    // Ловушка контракта: в `AuctionShowCargo` поле объявлено простым `$ref`, а
    // `nullable: true` стоит на самой схеме `CarRequirements`. По виду поля это
    // незаметно — поймано утверждением о типах, а не чтением схемы.
    const parsed = auctionDetailResponseSchema.parse({
      ...minimalDetail(),
      cargo: { car: null },
    })
    expect(parsed.cargo.car).toBeNull()
  })

  it('cargo.car при наличии разбирает nullable-габариты', () => {
    const parsed = auctionDetailResponseSchema.parse({
      ...minimalDetail(),
      cargo: {
        car: { type: 'Тягач', weight: 20, volume: null, width: null, length: null, height: null },
      },
    })
    expect(parsed.cargo.car).toEqual({
      type: 'Тягач',
      weight: 20,
      volume: null,
      width: null,
      length: null,
      height: null,
    })
  })
})
