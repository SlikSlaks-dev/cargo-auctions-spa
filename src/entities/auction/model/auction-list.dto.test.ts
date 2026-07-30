import { describe, expect, it } from 'vitest'

import type { components } from '@/shared/contract/generated'
import type { Assignable, Expect } from '@/shared/lib/type-assert'

import {
  auctionListItemSchema,
  auctionListResponseSchema,
  type AuctionListResponseDto,
} from './auction-list.dto'

type Schemas = components['schemas']

/**
 * Главная страховка слоя контракта: если кодогенерация обновит типы из схемы и ответ
 * начнёт содержать то, чего схема разбора не ждёт, сборка упадёт здесь.
 */
export type _ResponseAcceptsContract = Expect<
  Assignable<Schemas['AuctionListResponseBase'], AuctionListResponseDto>
>
export type _ItemAcceptsContract = Expect<
  Assignable<
    Schemas['AuctionListItem'],
    AuctionListResponseDto['data'] extends readonly (infer Item)[] | undefined ? Item : never
  >
>

describe('разбор списка: обязательность полей', () => {
  it('пустой объект — валидный ответ, потому что в схеме нет ни одного required', () => {
    expect(auctionListResponseSchema.parse({})).toEqual({})
  })

  it('пустой элемент списка тоже валиден', () => {
    expect(auctionListItemSchema.parse({})).toEqual({})
  })

  it('лишние поля отбрасываются, а не ломают разбор', () => {
    const parsed = auctionListItemSchema.parse({ main: { id: 1 }, unexpected: 'что-то' })
    expect(parsed).toEqual({ main: { id: 1 } })
  })
})

describe('разбор списка: nullable-поля из oneOf', () => {
  it('trading.price может отсутствовать целиком', () => {
    const parsed = auctionListItemSchema.parse({ trading: { price: null } })
    expect(parsed.trading?.price).toBeNull()
  })

  it('trading.your может отсутствовать целиком — у карточки три состояния, а не два', () => {
    const withoutBet = auctionListItemSchema.parse({ trading: { your: null } })
    const withBet = auctionListItemSchema.parse({ trading: { your: { bet: true } } })
    const unknown = auctionListItemSchema.parse({ trading: {} })

    expect(withoutBet.trading?.your).toBeNull()
    expect(withBet.trading?.your?.bet).toBe(true)
    expect(unknown.trading?.your).toBeUndefined()
  })

  it('cargo.car может быть null', () => {
    const parsed = auctionListItemSchema.parse({ cargo: { car: null } })
    expect(parsed.cargo?.car).toBeNull()
  })

  it('main.price_per_km допускает null', () => {
    const parsed = auctionListItemSchema.parse({ main: { price_per_km: null } })
    expect(parsed.main?.price_per_km).toBeNull()
  })

  it('your.last_bet допускает null при наличии самого объекта', () => {
    const parsed = auctionListItemSchema.parse({
      trading: { your: { bet: false, last_bet: null } },
    })
    expect(parsed.trading?.your).toEqual({ bet: false, last_bet: null })
  })
})

describe('разбор списка: enum-поля', () => {
  it('незнакомый статус аукциона сводится к Unknown', () => {
    const parsed = auctionListItemSchema.parse({ trading: { status: 'SomethingNew' } })
    expect(parsed.trading?.status).toBe('Unknown')
  })

  it('незнакомый тип аукциона сводится к Unknown', () => {
    const parsed = auctionListItemSchema.parse({ main: { auc_type: 'Tender' } })
    expect(parsed.main?.auc_type).toBe('Unknown')
  })

  it('торговый статус принимается по всем девяти значениям, а не по шести из схемы списка', () => {
    // OnPending, ChoosingWinner и Accepted есть в enum TradingStatus и в фильтре `status`,
    // но отсутствуют в инлайновом enum поля status_mobile. Принимаем их.
    for (const status of ['OnPending', 'ChoosingWinner', 'Accepted'] as const) {
      const parsed = auctionListItemSchema.parse({ trading: { status_mobile: status } })
      expect(parsed.trading?.status_mobile).toBe(status)
    }
  })

  it('nullable-enum сохраняет null и не подменяет его на Unknown', () => {
    const parsed = auctionListItemSchema.parse({ trading: { bid_measurement_type: null } })
    expect(parsed.trading?.bid_measurement_type).toBeNull()
  })

  it('незнакомое значение nullable-enum всё же сводится к Unknown', () => {
    const parsed = auctionListItemSchema.parse({ trading: { bid_measurement_type: 'PerTon' } })
    expect(parsed.trading?.bid_measurement_type).toBe('Unknown')
  })
})

describe('разбор списка: ошибки структуры не подавляются', () => {
  it('строка вместо числа не проходит разбор', () => {
    const result = auctionListItemSchema.safeParse({ main: { id: 'не число' } })
    expect(result.success).toBe(false)
  })

  it('массив вместо объекта не проходит разбор', () => {
    const result = auctionListResponseSchema.safeParse({ meta: [] })
    expect(result.success).toBe(false)
  })

  it('data должен быть массивом', () => {
    const result = auctionListResponseSchema.safeParse({ data: {} })
    expect(result.success).toBe(false)
  })
})

describe('разбор списка: реалистичный ответ', () => {
  it('проходит целиком и сохраняет значения', () => {
    const response = auctionListResponseSchema.parse({
      data: [
        {
          main: {
            id: 1042,
            cargo_num: 'ЗАЯВ-1042',
            cargo_date: '2026-08-03T09:00:00+03:00',
            auc_type: 'Down',
            order_uid: '550e8400-e29b-41d4-a716-446655440000',
            created_at: '2026-07-29T11:15:00+03:00',
            priority_sort: 10,
            is_assembly: false,
            price_per_km: 42.5,
          },
          organizer: {
            subscriber_id: 7,
            organization_id: 21,
            organization_name: 'ООО «Заказчик»',
            organization_inn: '7700000000',
            organization_kpp: '770001001',
            is_hide_organization: false,
          },
          route: {
            load: { city: 'Москва', address: 'ул. Складская, 1', city_gc_id: 1, points_count: 1 },
            unload: { city: 'Казань', address: 'пр. Победы, 10', city_gc_id: 2, points_count: 2 },
          },
          cargo: {
            name: 'Комплектующие',
            weight: 18.5,
            volume: 60,
            body_type: 'тентованный',
            truck_count: 1,
            loading_types: { side: true, top: false, rear: true, full: false },
            docs: { tir: false, cmr: true, t1: false, med: false },
            car: null,
          },
          trading: {
            status: 'Auction',
            status_mobile: 'Leading',
            start_time: '2026-07-30T10:00:00+03:00',
            stop_time: '2026-07-30T18:00:00+03:00',
            bid_measurement_type: 'PerRoute',
            can_set_bet: true,
            is_available: true,
            is_bidder: true,
            price: { start: 90000, current: 84000, current_no_vat: 70000 },
            your: { bet: true, last_bet: 84000 },
          },
          payment: { form: 'Безналичный', currency_code: '643' },
        },
      ],
      meta: { current_page: 1, from: 1, last_page: 4, per_page: 20, to: 20, total: 73 },
    })

    const [item] = response.data ?? []
    expect(item?.main?.order_uid).toBe('550e8400-e29b-41d4-a716-446655440000')
    expect(item?.trading?.price?.current).toBe(84000)
    expect(item?.cargo?.car).toBeNull()
    expect(response.meta?.total).toBe(73)
  })
})
