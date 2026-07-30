import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest'

import { auctionDetailResponseSchema } from '@/entities/auction/model/auction-detail.dto'
import { auctionListResponseSchema } from '@/entities/auction/model/auction-list.dto'
import { betListResponseSchema } from '@/entities/bet/model/bet.dto'
import { problemDetailSchema, validationProblemSchema } from '@/shared/contract/errors'

import { API_BASE } from './config'
import { SCENARIO } from './db/seed'
import { resetStore } from './db/store'
import { server } from './server'

/**
 * Интеграционные проверки мока: запрос уходит в сеть, перехватывается MSW и возвращается
 * ответом, который разбирается теми же схемами, что и в приложении.
 *
 * Последнее — главное здесь. Мок и клиент написаны по одному контракту, но независимо,
 * и если проекция разойдётся со схемой разбора, тест упадёт именно на этом.
 */

const ORIGIN = 'http://localhost'

beforeAll(() => {
  server.listen({ onUnhandledRequest: 'error' })
})

afterEach(() => {
  server.resetHandlers()
  // Стор изменяемый: без сброса ставка из одного теста утечёт в следующий.
  resetStore()
})

afterAll(() => {
  server.close()
})

async function postList(body: unknown): Promise<Response> {
  return fetch(`${ORIGIN}${API_BASE}/auctions/list`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })
}

async function getDetail(uuid: string): Promise<Response> {
  return fetch(`${ORIGIN}${API_BASE}/auctions/${uuid}`)
}

async function getBets(uuid: string, all = false): Promise<Response> {
  const query = all ? '?all=true' : ''
  return fetch(`${ORIGIN}${API_BASE}/auctions/${uuid}/bets${query}`)
}

async function postBet(uuid: string, body: unknown): Promise<Response> {
  return fetch(`${ORIGIN}${API_BASE}/auctions/${uuid}/bets`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })
}

describe('POST /auctions/list', () => {
  it('ответ разбирается схемой списка', async () => {
    const response = await postList({})
    expect(response.status).toBe(200)

    const parsed = auctionListResponseSchema.parse(await response.json())
    expect(parsed.data?.length).toBeGreaterThan(0)
    expect(parsed.meta?.total).toBeGreaterThan(0)
  })

  it('пагинация режет выдачу и считает мета-данные', async () => {
    const first = auctionListResponseSchema.parse(await (await postList({ per_page: 4 })).json())

    expect(first.data).toHaveLength(4)
    expect(first.meta?.current_page).toBe(1)
    expect(first.meta?.per_page).toBe(4)
    expect(first.meta?.from).toBe(1)
    expect(first.meta?.to).toBe(4)

    const second = auctionListResponseSchema.parse(
      await (await postList({ per_page: 4, page: 2 })).json(),
    )
    expect(second.meta?.current_page).toBe(2)
    expect(second.meta?.from).toBe(5)

    const firstUids = first.data?.map((item) => item.main?.order_uid)
    const secondUids = second.data?.map((item) => item.main?.order_uid)
    expect(firstUids).not.toEqual(secondUids)
  })

  it('фильтр по номеру заявки сужает выдачу', async () => {
    const all = auctionListResponseSchema.parse(await (await postList({ per_page: 100 })).json())
    const target = all.data?.[0]?.main?.cargo_num
    expect(target).toBeTruthy()

    const filtered = auctionListResponseSchema.parse(
      await (await postList({ cargo_num: target })).json(),
    )
    expect(filtered.data?.length).toBeGreaterThan(0)
    for (const item of filtered.data ?? []) {
      expect(item.main?.cargo_num).toContain(target)
    }
  })

  it('фильтр statuses принимает числа и сопоставляется со статусом аукциона', async () => {
    // Код 2 — Auction, «торги идут».
    const filtered = auctionListResponseSchema.parse(
      await (await postList({ statuses: [2], per_page: 100 })).json(),
    )
    expect(filtered.data?.length).toBeGreaterThan(0)
    for (const item of filtered.data ?? []) {
      expect(item.trading?.status).toBe('Auction')
    }
  })

  it('фильтр status принимает строки и сопоставляется с торговым статусом', async () => {
    const filtered = auctionListResponseSchema.parse(
      await (await postList({ status: ['NotParticipating'], per_page: 100 })).json(),
    )
    expect(filtered.data?.length).toBeGreaterThan(0)
    for (const item of filtered.data ?? []) {
      expect(item.trading?.status_mobile).toBe('NotParticipating')
    }
  })

  it('фильтр по типу аукциона работает', async () => {
    const filtered = auctionListResponseSchema.parse(
      await (await postList({ auc_type: ['Down'], per_page: 100 })).json(),
    )
    expect(filtered.data?.length).toBeGreaterThan(0)
    for (const item of filtered.data ?? []) {
      expect(item.main?.auc_type).toBe('Down')
    }
  })

  it('несовпадающий фильтр даёт пустую выдачу, а не ошибку', async () => {
    const empty = auctionListResponseSchema.parse(
      await (await postList({ cargo_num: 'нет-такого-номера' })).json(),
    )
    expect(empty.data).toEqual([])
    expect(empty.meta?.total).toBe(0)
    // Контракт объявляет from и to не-nullable, поэтому при пустой выборке это нули.
    expect(empty.meta?.from).toBe(0)
    expect(empty.meta?.to).toBe(0)
  })

  it('некорректное тело запроса даёт 422 с описанием полей', async () => {
    const response = await postList({ per_page: 'много' })
    expect(response.status).toBe(422)

    const body = validationProblemSchema.parse(await response.json())
    expect(body.code).toBe('validation_failed')
    expect(body.errors[0]?.field).toBe('per_page')
  })
})

describe('GET /auctions/{uuid}', () => {
  it('ответ разбирается схемой детальной', async () => {
    const response = await getDetail(SCENARIO.upUserLeading)
    expect(response.status).toBe(200)

    const parsed = auctionDetailResponseSchema.parse(await response.json())
    expect(parsed.main.order_uid).toBe(SCENARIO.upUserLeading)
    expect(parsed.trading.price?.step).not.toBeNull()
  })

  it('несуществующий аукцион даёт 404 в формате ProblemDetail', async () => {
    const response = await getDetail('00000000-0000-4000-8000-999999999999')
    expect(response.status).toBe(404)

    // Тело разбирается схемой ProblemDetail — проверяется формат, а не только код.
    const body = problemDetailSchema.parse(await response.json())
    expect(body.code).toBe('not_found')
    expect(body.trace_id).toBeTruthy()
  })

  it('сценарный аукцион отдаёт 503 для проверки состояния недоступности', async () => {
    const response = await getDetail(SCENARIO.alwaysUnavailable)
    expect(response.status).toBe(503)
    expect(problemDetailSchema.parse(await response.json()).code).toBe('service_unavailable')
  })
})

describe('GET /auctions/{uuid}/bets', () => {
  it('ответ разбирается схемой ставок', async () => {
    const response = await getBets(SCENARIO.upUserLeading)
    const parsed = betListResponseSchema.parse(await response.json())
    expect(parsed.bets.length).toBeGreaterThan(0)
  })

  it('без all=true отклонённые ставки не отдаются', async () => {
    const withoutAll = betListResponseSchema.parse(
      await (await getBets(SCENARIO.withRejectedBets)).json(),
    )
    const withAll = betListResponseSchema.parse(
      await (await getBets(SCENARIO.withRejectedBets, true)).json(),
    )

    expect(withoutAll.bets.every((bet) => bet.is_rejected === false)).toBe(true)
    expect(withAll.bets.length).toBeGreaterThan(withoutAll.bets.length)
    expect(withAll.bets.some((bet) => bet.is_rejected === true)).toBe(true)
  })

  it('аукцион без ставок отдаёт пустой список, а не ошибку', async () => {
    const parsed = betListResponseSchema.parse(
      await (await getBets(SCENARIO.fixPriceNoBets)).json(),
    )
    expect(parsed.bets).toEqual([])
  })
})

describe('POST /auctions/{uuid}/bets', () => {
  it('принятая ставка меняет состояние во всех трёх ответах', async () => {
    const before = auctionDetailResponseSchema.parse(
      await (await getDetail(SCENARIO.downUserLosing)).json(),
    )
    const step = before.trading.price?.step ?? 0
    const current = before.trading.price?.current ?? 0
    const nextPrice = current - step

    const response = await postBet(SCENARIO.downUserLosing, { price: nextPrice })
    expect(response.status).toBe(200)

    // Детальная: своя ставка появилась, текущая цена сдвинулась.
    const after = auctionDetailResponseSchema.parse(
      await (await getDetail(SCENARIO.downUserLosing)).json(),
    )
    expect(after.trading.your?.bet).toBe(true)
    expect(after.trading.your?.last_bet_with_vat).toBe(nextPrice)
    expect(after.trading.price?.current).toBe(nextPrice)
    expect(after.trading.status_mobile).toBe('Leading')

    // История ставок: наша ставка на первом месте.
    const bets = betListResponseSchema.parse(await (await getBets(SCENARIO.downUserLosing)).json())
    const own = bets.bets.find((bet) => bet.price_with_vat === nextPrice)
    expect(own?.place).toBe(1)

    // Список: та же цена и тот же торговый статус.
    const list = auctionListResponseSchema.parse(await (await postList({ per_page: 100 })).json())
    const item = list.data?.find((entry) => entry.main?.order_uid === SCENARIO.downUserLosing)
    expect(item?.trading?.price?.current).toBe(nextPrice)
    expect(item?.trading?.your?.bet).toBe(true)
    expect(item?.trading?.status_mobile).toBe('Leading')
  })

  it('повторная ставка изменяет существующую, а не добавляет вторую', async () => {
    const detail = auctionDetailResponseSchema.parse(
      await (await getDetail(SCENARIO.downUserLosing)).json(),
    )
    const step = detail.trading.price?.step ?? 0
    const current = detail.trading.price?.current ?? 0

    await postBet(SCENARIO.downUserLosing, { price: current - step })
    const afterFirst = betListResponseSchema.parse(
      await (await getBets(SCENARIO.downUserLosing)).json(),
    )

    await postBet(SCENARIO.downUserLosing, { price: current - step * 2 })
    const afterSecond = betListResponseSchema.parse(
      await (await getBets(SCENARIO.downUserLosing)).json(),
    )

    expect(afterSecond.bets).toHaveLength(afterFirst.bets.length)
  })

  it('ставка в неверную сторону даёт 422 с полем price', async () => {
    const detail = auctionDetailResponseSchema.parse(
      await (await getDetail(SCENARIO.downUserLosing)).json(),
    )
    const current = detail.trading.price?.current ?? 0

    // Аукцион на понижение: цена выше текущей недопустима.
    const response = await postBet(SCENARIO.downUserLosing, { price: current + 1000 })
    expect(response.status).toBe(422)

    const body = validationProblemSchema.parse(await response.json())
    expect(body.code).toBe('validation_failed')
    expect(body.errors[0]).toMatchObject({ field: 'price', code: 'must_decrease' })
  })

  it('отрицательная цена отклоняется', async () => {
    const response = await postBet(SCENARIO.downUserLosing, { price: -1 })
    expect(response.status).toBe(422)
    expect(validationProblemSchema.parse(await response.json()).errors[0]?.code).toBe(
      'not_positive',
    )
  })

  it('отсутствие цены в теле отклоняется разбором запроса', async () => {
    const response = await postBet(SCENARIO.downUserLosing, {})
    expect(response.status).toBe(422)
    expect(validationProblemSchema.parse(await response.json()).errors[0]?.field).toBe('price')
  })

  it('аукцион с закрытыми ставками отвечает 422, а не 200', async () => {
    const response = await postBet(SCENARIO.betsForbidden, { price: 1000 })
    expect(response.status).toBe(422)
    expect(validationProblemSchema.parse(await response.json()).errors[0]?.code).toBe(
      'bets_forbidden',
    )
  })

  it('ставка по несуществующему аукциону даёт 404', async () => {
    const response = await postBet('00000000-0000-4000-8000-999999999999', { price: 1000 })
    expect(response.status).toBe(404)
  })
})
