import { describe, expect, it } from 'vitest'

import { CITIES } from '@/shared/config/cities'

import { buildListRequest } from './build-list-request'

function build(filters: Parameters<typeof buildListRequest>[0]['filters']) {
  return buildListRequest({ filters, page: 1, perPage: 20 })
}

describe('сборка тела запроса списка', () => {
  it('без фильтров отправляется только пагинация', () => {
    // Пустые значения не превращаются в `null` и не занимают место в теле:
    // необязательное поле, которого нет, и поле со значением `null` — разные вещи.
    expect(buildListRequest({ filters: {}, page: 3, perPage: 50 })).toEqual({
      page: 3,
      per_page: 50,
    })
  })

  it('статус аукциона уходит числами в поле `statuses`', () => {
    // Ловушка контракта №1: `statuses` — это статус аукциона, хотя по имени
    // напрашивается «список торговых статусов».
    const request = build({ auction_status: ['Auction', 'Finished'] })

    expect(request.statuses).toEqual([2, 6])
    expect(request.status).toBeUndefined()
  })

  it('торговый статус пользователя уходит строками в поле `status`', () => {
    // Ловушка контракта №2: `status` в запросе — статус пользователя, а в ответе
    // `trading.status` — статус аукциона. Именование инвертировано.
    const request = build({ my_status: ['Leading', 'Losing'] })

    expect(request.status).toEqual(['Leading', 'Losing'])
    expect(request.statuses).toBeUndefined()
    // `mobile_statuses` не отправляется: тот же фильтр числами покрывает не все
    // значения enum'а, и дублирование контракт не описывает.
    expect(request.mobile_statuses).toBeUndefined()
  })

  it('статус без числового кода в схеме не отправляется', () => {
    // Кода нет только у `Unknown`, и придумывать его нельзя: это значение,
    // которого контракт не определяет.
    expect(build({ auction_status: ['Unknown'] }).statuses).toBeUndefined()
  })

  it('город отправляется названием и идентификатором одновременно', () => {
    const kazan = CITIES.find((city) => city.name === 'Казань')
    const request = build({ load_city: 'Казань', unload_city: 'Москва' })

    expect(request.load_city).toBe('Казань')
    expect(request.load_gc_id).toBe(kazan?.gcId)
    expect(request.unload_city).toBe('Москва')
    expect(request.unload_gc_id).toBe(1)
  })

  it('город вне справочника уходит одним названием, без идентификатора', () => {
    const request = build({ load_city: 'Хогсмид' })

    expect(request.load_city).toBe('Хогсмид')
    expect(request.load_gc_id).toBeUndefined()
  })

  it('календарная дата превращается в момент времени со смещением', () => {
    const request = build({ load_date_from: '2026-03-05', load_date_to: '2026-03-07' })

    // Проверяется форма, а не буквальная строка: смещение зависит от часового пояса,
    // в котором запущены тесты, и прибивать его гвоздями значило бы проверять
    // настройку машины, а не код.
    expect(request.load_date_from).toMatch(/^2026-03-05T00:00:00[+-]\d{2}:\d{2}$/u)
    expect(request.load_date_to).toMatch(/^2026-03-07T23:59:59[+-]\d{2}:\d{2}$/u)
  })

  it('верхняя граница даты включает весь день', () => {
    // Иначе фильтр «по 7 марта» отбрасывал бы всё, что грузится 7 марта после полуночи.
    const end = new Date(build({ load_date_to: '2026-03-07' }).load_date_to ?? '')

    expect(end.getDate()).toBe(7)
    expect(end.getHours()).toBe(23)
    expect(end.getMinutes()).toBe(59)
  })

  it('цена уходит в фильтр текущей цены', () => {
    const request = build({ price_from: 50_000, price_to: 120_000 })

    expect(request.current_price_from).toBe(50_000)
    expect(request.current_price_to).toBe(120_000)
    // За километр — отдельная пара фильтров, задание её не требует.
    expect(request.price_per_km_from).toBeUndefined()
  })

  it('нулевая граница цены сохраняется, а не считается пустым значением', () => {
    expect(build({ price_from: 0 }).current_price_from).toBe(0)
  })

  it('флаги отправляются как есть', () => {
    const request = build({ is_available: true, is_bidder: false })

    expect(request.is_available).toBe(true)
    expect(request.is_bidder).toBe(false)
  })

  it('полный набор фильтров собирается в одно тело', () => {
    const request = buildListRequest({
      filters: {
        cargo_num: '00000001059',
        auc_type: ['Up', 'Down'],
        auction_status: ['Auction'],
        my_status: ['Leading'],
        load_city: 'Москва',
        unload_city: 'Казань',
        load_date_from: '2026-03-05',
        load_date_to: '2026-03-07',
        is_available: true,
        is_bidder: true,
        price_from: 10_000,
        price_to: 20_000,
      },
      page: 2,
      perPage: 20,
    })

    expect(Object.keys(request).sort()).toEqual(
      [
        'auc_type',
        'cargo_num',
        'current_price_from',
        'current_price_to',
        'is_available',
        'is_bidder',
        'load_city',
        'load_date_from',
        'load_date_to',
        'load_gc_id',
        'page',
        'per_page',
        'status',
        'statuses',
        'unload_city',
        'unload_gc_id',
      ].sort(),
    )
  })
})
