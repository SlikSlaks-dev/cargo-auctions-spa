import { describe, expect, it } from 'vitest'

import { auctionListItemSchema } from './auction-list.dto'
import { toAuctionListItemVm } from './auction-list.vm'

/** Разбор всегда идёт через схему: маппер обязан работать с тем, что реально приходит. */
function mapRaw(raw: unknown) {
  return toAuctionListItemVm(auctionListItemSchema.parse(raw))
}

describe('маппер списка: пустой ответ', () => {
  it('пустой элемент не роняет маппер', () => {
    // В схеме списка нет ни одного `required`, поэтому это легальный элемент.
    const vm = mapRaw({})

    expect(vm.auctionUuid).toBe('')
    expect(vm.cargoNum).toBeNull()
    expect(vm.status).toBe('Unknown')
    expect(vm.aucType).toBe('Unknown')
    expect(vm.currentPrice).toBeNull()
  })

  it('незнакомые значения enum получают подпись и тон, а не пустоту', () => {
    const vm = mapRaw({ trading: { status: 'СовсемНовыйСтатус' } })

    expect(vm.status).toBe('Unknown')
    expect(vm.statusLabel).toBe('Неизвестный статус')
    expect(vm.statusTone).toBe('neutral')
  })
})

describe('маппер списка: нормализация «пустых» значений', () => {
  it('пустые строки становятся null', () => {
    const vm = mapRaw({
      main: { cargo_num: '   ' },
      cargo: { name: '', body_type: '' },
      route: { load: { city: '' } },
    })

    expect(vm.cargoNum).toBeNull()
    expect(vm.cargoName).toBeNull()
    expect(vm.bodyType).toBeNull()
    expect(vm.loadCity).toBeNull()
  })

  it('нулевая цена за км означает «расстояние неизвестно» и становится null', () => {
    // Контракт: price_per_km = current_no_vat / distance, ноль при distance = 0.
    expect(mapRaw({ main: { price_per_km: 0 } }).pricePerKm).toBeNull()
    expect(mapRaw({ main: { price_per_km: 16.39 } }).pricePerKm).toBe(16.39)
  })

  it('нулевое число точек и машин тоже означает отсутствие данных', () => {
    const vm = mapRaw({ route: { load: { points_count: 0 } }, cargo: { truck_count: 0 } })

    expect(vm.loadPointsCount).toBeNull()
    expect(vm.truckCount).toBeNull()
  })

  it('нулевая цена сохраняется: ноль рублей — осмысленное значение', () => {
    expect(mapRaw({ trading: { price: { current: 0 } } }).currentPrice).toBe(0)
  })
})

describe('маппер списка: три состояния своей ставки', () => {
  it('блок your отсутствует — «неизвестно», а не «ставки нет»', () => {
    expect(mapRaw({ trading: {} }).hasOwnBet).toBeNull()
    expect(mapRaw({ trading: { your: null } }).hasOwnBet).toBeNull()
  })

  it('ставка есть', () => {
    const vm = mapRaw({ trading: { your: { bet: true, last_bet: 84_000 } } })

    expect(vm.hasOwnBet).toBe(true)
    expect(vm.ownLastBet).toBe(84_000)
  })

  it('ставки нет', () => {
    expect(mapRaw({ trading: { your: { bet: false } } }).hasOwnBet).toBe(false)
  })
})

describe('маппер списка: главное действие карточки', () => {
  it('можно ставить и своей ставки нет — «Сделать ставку»', () => {
    const vm = mapRaw({ trading: { can_set_bet: true, your: { bet: false } } })

    expect(vm.primaryAction).toEqual({ kind: 'place-bet', label: 'Сделать ставку' })
  })

  it('можно ставить и своя ставка есть — «Изменить ставку»', () => {
    const vm = mapRaw({ trading: { can_set_bet: true, your: { bet: true } } })

    expect(vm.primaryAction).toEqual({ kind: 'edit-bet', label: 'Изменить ставку' })
  })

  it('неизвестность про свою ставку трактуется как её отсутствие', () => {
    // Осторожная трактовка: предложить поставить безопаснее, чем предложить изменить
    // ставку, которой может не быть.
    const vm = mapRaw({ trading: { can_set_bet: true } })

    expect(vm.primaryAction.kind).toBe('place-bet')
  })

  it('ставить нельзя, но пользователь участвовал — «Смотреть ставки»', () => {
    const vm = mapRaw({ trading: { can_set_bet: false, is_bidder: true } })

    expect(vm.primaryAction).toEqual({ kind: 'view-bets', label: 'Смотреть ставки' })
  })

  it('своя ставка есть при закрытых торгах — тоже «Смотреть ставки»', () => {
    const vm = mapRaw({ trading: { can_set_bet: false, your: { bet: true } } })

    expect(vm.primaryAction.kind).toBe('view-bets')
  })

  it('завершённые торги без участия — disabled с понятной причиной', () => {
    for (const status of ['Finished', 'Canceled', 'Stopped'] as const) {
      const vm = mapRaw({ trading: { can_set_bet: false, status } })

      expect(vm.primaryAction).toEqual({ kind: 'disabled', label: 'Торги завершены' })
    }
  })

  it('идущие торги без доступа — disabled с другой причиной', () => {
    const closed = mapRaw({
      trading: { can_set_bet: false, status: 'Auction', is_available: true },
    })
    const unavailable = mapRaw({ trading: { can_set_bet: false, status: 'Auction' } })

    expect(closed.primaryAction).toEqual({ kind: 'disabled', label: 'Ставки закрыты' })
    expect(unavailable.primaryAction).toEqual({ kind: 'disabled', label: 'Недоступен' })
  })

  it('возможность ставить сильнее факта участия', () => {
    // Иначе участник, которому открыли повторную ставку, увидел бы «Смотреть ставки».
    const vm = mapRaw({ trading: { can_set_bet: true, is_bidder: true, your: { bet: true } } })

    expect(vm.primaryAction.kind).toBe('edit-bet')
  })
})

describe('маппер списка: база НДС своей ставки', () => {
  /*
   * `your.last_bet` контракт отдаёт без НДС, а `price.current` — с НДС. У лидирующего
   * участника это одна и та же ставка, и без признака базы карточка печатала её рядом
   * с текущей ценой двумя разными числами.
   */
  it('признак базы берётся из trading, а не из your', () => {
    const vm = mapRaw({
      trading: { your: { bet: true, last_bet: 70_833 }, is_last_bet_with_vat: false },
    })

    expect(vm.ownLastBet).toBe(70_833)
    expect(vm.ownLastBetWithVat).toBe(false)
  })

  it('без признака база считается неизвестной, а не «без НДС»', () => {
    // Подписывать сумму денег наугад нельзя: отсутствие поля — это не `false`.
    expect(
      mapRaw({ trading: { your: { bet: true, last_bet: 1000 } } }).ownLastBetWithVat,
    ).toBeNull()
  })
})

describe('маппер списка: маршрут и груз', () => {
  it('переносит маршрут, даты и груз целиком', () => {
    const vm = mapRaw({
      main: { order_uid: '550e8400-e29b-41d4-a716-446655440000', cargo_num: 'ЗАЯВ-1042' },
      route: {
        load: { city: 'Москва', address: 'ул. Складская, 1', date: '2026-08-03T09:00:00+03:00' },
        unload: { city: 'Казань', address: 'пр. Победы, 10', points_count: 2 },
      },
      cargo: { name: 'Комплектующие', weight: 18.5, volume: 60, body_type: 'тентованный' },
      payment: { currency_code: '643' },
    })

    expect(vm.auctionUuid).toBe('550e8400-e29b-41d4-a716-446655440000')
    expect(vm.cargoNum).toBe('ЗАЯВ-1042')
    expect(vm.loadCity).toBe('Москва')
    expect(vm.unloadCity).toBe('Казань')
    expect(vm.unloadPointsCount).toBe(2)
    expect(vm.weightTons).toBe(18.5)
    expect(vm.bodyType).toBe('тентованный')
    expect(vm.currencyCode).toBe('643')
  })
})

describe('маппер списка: тоны статусов', () => {
  it('перебитая ставка помечается тревожным тоном', () => {
    expect(mapRaw({ trading: { status_mobile: 'Losing' } }).tradingStatusTone).toBe('danger')
  })

  it('лидирование и победа — успехом', () => {
    expect(mapRaw({ trading: { status_mobile: 'Leading' } }).tradingStatusTone).toBe('success')
    expect(mapRaw({ trading: { status_mobile: 'Winner' } }).tradingStatusTone).toBe('success')
  })

  it('отменённый аукцион — опасным', () => {
    expect(mapRaw({ trading: { status: 'Canceled' } }).statusTone).toBe('danger')
  })
})
