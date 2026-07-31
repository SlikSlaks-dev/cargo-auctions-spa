import { describe, expect, it } from 'vitest'

import { auctionDetailResponseSchema } from './auction-detail.dto'
import { toAuctionDetailVm } from './auction-detail.vm'

/**
 * Маппер детальной. Проверяется то, чего в контракте нет и что собирается руками:
 * груз из точек маршрута, порядок точек, склейка дублирующихся флагов ограничений.
 *
 * Вход всегда проходит через схему разбора, а не собирается объектом напрямую:
 * иначе тест проверял бы маппер на данных, которые реальный ответ дать не может.
 */
function toVm(response: Record<string, unknown>) {
  return toAuctionDetailVm(
    auctionDetailResponseSchema.parse({
      main: {},
      organizer: {},
      contacts: [],
      cargo: {},
      trading: {},
      payment: {},
      assembly: {},
      routes: [],
      admitted_organizations: [],
      ...response,
    }),
  )
}

function loadingPoint(rowNum: number, cargo: Record<string, unknown>) {
  return { row_num: rowNum, op_type: 'Loading', cargo }
}

describe('маппер детальной: груз собирается из точек маршрута', () => {
  it('вес и объём складываются по всем точкам погрузки', () => {
    // В `AuctionShowCargo` нет ни веса, ни объёма — только в `routes[].cargo`,
    // и там они приходят строками.
    const vm = toVm({
      routes: [
        loadingPoint(1, { name: 'Автозапчасти', weight: '10.500', volume: '20.000' }),
        loadingPoint(2, { name: 'Прокладки', weight: '4.250', volume: '5.500' }),
        { row_num: 3, op_type: 'Unloading', cargo: { weight: '14.750', volume: '25.500' } },
      ],
    })

    // Точка выгрузки в сумму не входит: иначе вес удваивается на каждом маршруте.
    expect(vm.cargo.weightTons).toBe(14.75)
    expect(vm.cargo.volumeM3).toBe(25.5)
  })

  it('название берётся из первой точки погрузки, у которой оно есть', () => {
    const vm = toVm({
      routes: [
        loadingPoint(1, { weight: '1.000' }),
        loadingPoint(2, { name: 'Продукты питания' }),
        loadingPoint(3, { name: 'Прочее' }),
      ],
    })

    expect(vm.cargo.name).toBe('Продукты питания')
  })

  it('без точек погрузки вес и название остаются пустыми, а не нулевыми', () => {
    const vm = toVm({ routes: [{ row_num: 1, op_type: 'Unloading', cargo: { weight: '3.000' } }] })

    expect(vm.cargo.name).toBeNull()
    expect(vm.cargo.weightTons).toBeNull()
    expect(vm.cargo.volumeM3).toBeNull()
  })

  it('нечисловые строки веса не превращаются в NaN', () => {
    const vm = toVm({
      routes: [loadingPoint(1, { weight: 'не указан' }), loadingPoint(2, { weight: '2,500' })],
    })

    // Запятая как разделитель допустима, мусор отбрасывается.
    expect(vm.cargo.weightTons).toBe(2.5)
  })
})

describe('маппер детальной: порядок точек маршрута', () => {
  it('точки сортируются по row_num, а не по порядку в ответе', () => {
    const vm = toVm({
      routes: [
        { row_num: 3, op_type: 'Unloading' },
        { row_num: 1, op_type: 'Loading' },
        { row_num: 2, op_type: 'Loading' },
      ],
    })

    expect(vm.route.map((point) => point.rowNum)).toEqual([1, 2, 3])
  })

  it('точки без номера уходят в конец, сохраняя исходный порядок', () => {
    const vm = toVm({
      routes: [
        { op_type: 'Unloading', location: { city_name: 'Казань' } },
        { row_num: 1, op_type: 'Loading', location: { city_name: 'Москва' } },
        { op_type: 'Unloading', location: { city_name: 'Самара' } },
      ],
    })

    expect(vm.route.map((point) => point.city)).toEqual(['Москва', 'Казань', 'Самара'])
  })

  it('незнакомый тип операции получает нейтральную подпись, а не пустоту', () => {
    const vm = toVm({ routes: [{ row_num: 1, op_type: 'Teleport' }] })

    expect(vm.route[0]?.opType).toBe('Unknown')
    expect(vm.route[0]?.opTypeLabel).toBe('Не указано')
  })
})

describe('маппер детальной: ограничения', () => {
  it('история ставок скрыта, если флаг стоит хотя бы в одном из двух мест', () => {
    // Контракт объявляет `hide_bets_history` и в корне, и в `trading`,
    // а приоритет не задаёт.
    expect(toVm({ hide_bets_history: true }).restrictions.hideBetsHistory).toBe(true)
    expect(toVm({ trading: { hide_bets_history: true } }).restrictions.hideBetsHistory).toBe(true)
    expect(toVm({}).restrictions.hideBetsHistory).toBe(false)
  })

  it('скрытые контакты убирают и список контактов, и адреса с телефонами точек', () => {
    const response = {
      contacts: [{ name: 'Иванов', phone: '+7 900 000-00-00' }],
      routes: [
        {
          row_num: 1,
          op_type: 'Loading',
          location: { city_name: 'Москва', loading_address: 'ул. Ленина, 1' },
          contact: { name: 'Петров', phone: '+7 900 111-11-11' },
        },
      ],
    }

    const visible = toVm(response)
    expect(visible.contacts).toHaveLength(1)
    expect(visible.route[0]?.address).toBe('ул. Ленина, 1')
    expect(visible.route[0]?.contactPhone).toBe('+7 900 111-11-11')

    const hidden = toVm({
      ...response,
      trading: { hide_points_address_and_contacts: true },
    })
    expect(hidden.contacts).toEqual([])
    expect(hidden.route[0]?.address).toBeNull()
    expect(hidden.route[0]?.contactPhone).toBeNull()
    // Город остаётся: флаг закрывает адрес и контакты, а не сам маршрут.
    expect(hidden.route[0]?.city).toBe('Москва')
  })

  it('скрытая цена груза становится отсутствующей, а не нулевой', () => {
    expect(toVm({ cargo: { price: '150000.00' } }).cargo.price).toBe(150_000)
    expect(
      toVm({ cargo: { price: '150000.00' }, trading: { no_view_cargo_price: true } }).cargo.price,
    ).toBeNull()
  })
})

describe('маппер детальной: цены и своя ставка', () => {
  it('нулевая цена за км означает «расстояние неизвестно»', () => {
    // Так записано в самом контракте: `price_per_km = 0` при `distance = 0`.
    expect(toVm({ trading: { price: { price_per_km: 0 } } }).price.pricePerKm).toBeNull()
    expect(toVm({ trading: { price: { price_per_km: 42.5 } } }).price.pricePerKm).toBe(42.5)
  })

  it('отсутствие блока your — это «неизвестно», а не «ставки нет»', () => {
    expect(toVm({}).ownBet).toBeNull()
    expect(toVm({ trading: { your: {} } }).ownBet).toEqual({
      hasBet: false,
      lastBet: null,
      lastBetWithVat: null,
      isLastBetWithVat: null,
      isWin: false,
    })
  })

  it('база НДС своей ставки берётся из контракта, а не угадывается', () => {
    // `is_last_bet_with_vat` объявлен nullable: без него подписать сумму нечем.
    const unknown = toVm({ trading: { your: { bet: true, last_bet: 1000 } } })
    expect(unknown.ownBet?.isLastBetWithVat).toBeNull()

    const withVat = toVm({
      trading: { your: { bet: true, last_bet: 1000 }, is_last_bet_with_vat: true },
    })
    expect(withVat.ownBet?.isLastBetWithVat).toBe(true)
  })

  it('весь ценовой блок из null не роняет маппер', () => {
    const vm = toVm({
      trading: {
        price: { start: null, current: null, available: null, min: null, max: null, step: null },
      },
    })

    expect(vm.price.current).toBeNull()
    expect(vm.price.step).toBeNull()
  })
})

describe('маппер детальной: подписи и справочные поля', () => {
  it('флаги погрузки и документов разворачиваются в подписи', () => {
    const vm = toVm({
      cargo: {
        loading_types: { side: true, top: false, rear: true },
        docs: { cmr: true, med: true },
      },
    })

    expect(vm.cargo.loadingTypes).toEqual(['боковая', 'задняя'])
    expect(vm.cargo.docs).toEqual(['CMR', 'медкнижка'])
  })

  it('единица отсрочки платежа берётся из enum, а не выдумывается', () => {
    expect(toVm({ payment: { delay: 30, delay_type: 'WorkDays' } }).payment.delayUnitLabel).toBe(
      'рабочих дней',
    )
    // `delay_type` объявлен nullable на уровне схемы — подпись должна остаться осмысленной.
    expect(toVm({ payment: { delay: 30, delay_type: null } }).payment.delayUnitLabel).toBe('дней')
  })

  it('требования к машине допускают null целиком', () => {
    expect(toVm({ cargo: { car: null } }).cargo.car).toBeNull()
    expect(toVm({ cargo: { car: { type: 'фургон', weight: 20 } } }).cargo.car?.type).toBe('фургон')
  })
})
