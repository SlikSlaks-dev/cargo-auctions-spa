import { describe, expect, it } from 'vitest'

import type { components } from '@/shared/contract/generated'
import type { Assignable, Expect } from '@/shared/lib/type-assert'

import { betListResponseSchema, type BetListResponseDto } from './bet.dto'

type Schemas = components['schemas']

export type _BetsAcceptContract = Expect<Assignable<Schemas['BetListResponse'], BetListResponseDto>>

describe('разбор ставок: обязательность', () => {
  it('bets — единственное обязательное поле корня', () => {
    expect(betListResponseSchema.parse({ bets: [] })).toEqual({ bets: [] })
    expect(betListResponseSchema.safeParse({}).success).toBe(false)
  })

  it('пустой список — валидное состояние, а не ошибка', () => {
    // Соответствует empty state «ставок пока нет».
    expect(betListResponseSchema.parse({ bets: [] }).bets).toHaveLength(0)
  })

  it('внутри ставки обязательных полей нет', () => {
    expect(betListResponseSchema.parse({ bets: [{}] }).bets[0]).toEqual({})
  })
})

describe('разбор ставок: значения-заглушки сохраняются как есть', () => {
  it('пустые строки и ноль доходят до маппера без изменений', () => {
    // Схема документирует «пустая строка если не отменена» для cancel_reason,
    // «пустая строка если не задано» для contact_phone и organization_name,
    // «0 если не задан» для run_number. Приведение к null — задача маппера,
    // иначе слой разбора начал бы принимать решения за интерфейс.
    const parsed = betListResponseSchema.parse({
      bets: [{ cancel_reason: '', contact_phone: '', organization_name: '', run_number: 0 }],
    })

    expect(parsed.bets[0]).toEqual({
      cancel_reason: '',
      contact_phone: '',
      organization_name: '',
      run_number: 0,
    })
  })
})

describe('разбор ставок: nullable-поля', () => {
  it('место в рейтинге допускает null', () => {
    const parsed = betListResponseSchema.parse({ bets: [{ place: null }] })
    expect(parsed.bets[0]?.place).toBeNull()
  })

  it('комментарий перевозчика допускает null', () => {
    const parsed = betListResponseSchema.parse({ bets: [{ transporter_comment: null }] })
    expect(parsed.bets[0]?.transporter_comment).toBeNull()
  })

  it('price_info дублирует цены и целиком опционален', () => {
    const withInfo = betListResponseSchema.parse({
      bets: [
        {
          price_with_vat: 84000,
          price_no_vat: 70000,
          price_info: {
            price_with_vat: 84000,
            price_no_vat: 70000,
            payment_type: 'Безналичный',
            vat_rate: '20',
          },
        },
      ],
    })
    const withoutInfo = betListResponseSchema.parse({ bets: [{ price_with_vat: 84000 }] })

    expect(withInfo.bets[0]?.price_info?.vat_rate).toBe('20')
    expect(withoutInfo.bets[0]?.price_info).toBeUndefined()
  })
})

describe('разбор ставок: ошибки структуры', () => {
  it('bets должен быть массивом', () => {
    expect(betListResponseSchema.safeParse({ bets: {} }).success).toBe(false)
  })

  it('строка вместо цены не проходит разбор', () => {
    expect(betListResponseSchema.safeParse({ bets: [{ price_with_vat: '84000' }] }).success).toBe(
      false,
    )
  })
})

describe('разбор ставок: реалистичный ответ', () => {
  it('сохраняет признаки победителя, отклонения и встречной ставки', () => {
    const parsed = betListResponseSchema.parse({
      bets: [
        {
          id: 501,
          created_at: '2026-07-30T12:05:00+03:00',
          auction_id: 1042,
          subscriber_id: 88,
          contact_name: 'Иванов И.',
          contact_phone: '+7 900 000-00-00',
          price_with_vat: 84000,
          price_no_vat: 70000,
          organization_id: 91,
          organization_inn: '5000000000',
          organization_name: 'ООО «Перевозчик»',
          transporter_comment: null,
          is_rejected: false,
          is_counter: false,
          place: 1,
          is_win: true,
          run_number: 0,
          cancel_reason: '',
        },
        {
          id: 502,
          price_with_vat: 86000,
          price_no_vat: 71666,
          organization_name: '',
          is_rejected: true,
          is_counter: true,
          place: null,
          is_win: false,
          cancel_reason: 'Отозвана перевозчиком',
        },
      ],
    })

    expect(parsed.bets).toHaveLength(2)
    expect(parsed.bets[0]?.is_win).toBe(true)
    expect(parsed.bets[1]?.is_rejected).toBe(true)
    expect(parsed.bets[1]?.cancel_reason).toBe('Отозвана перевозчиком')
    expect(parsed.bets[1]?.place).toBeNull()
  })
})
