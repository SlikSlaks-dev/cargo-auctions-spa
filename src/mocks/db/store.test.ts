import { beforeEach, describe, expect, it } from 'vitest'

import { CURRENT_USER } from '../config'

import { isBidderOf, toBetItems, toDetail, toListItem, tradingStatusOf } from './project'
import { SCENARIO } from './seed'
import { findRecord, placeBet, resetStore } from './store'

/** Фиксированное «сейчас» — иначе тесты зависят от момента запуска. */
const NOW = new Date('2026-07-30T12:00:00.000Z')

beforeEach(() => {
  resetStore(NOW)
})

function record(uuid: string) {
  const found = findRecord(uuid)
  if (found === undefined) throw new Error(`Аукцион ${uuid} отсутствует в наборе`)
  return found
}

describe('состояние действительно меняется', () => {
  it('ставка попадает в историю и становится текущей ценой', () => {
    const before = record(SCENARIO.upUserLeading)
    const priceBefore = before.price.current

    const outcome = placeBet(SCENARIO.upUserLeading, 90_000, NOW)

    expect(outcome.kind).toBe('accepted')
    expect(record(SCENARIO.upUserLeading).price.current).toBe(90_000)
    expect(record(SCENARIO.upUserLeading).price.current).not.toBe(priceBefore)
  })

  it('изменение видно во всех трёх проекциях одновременно', () => {
    placeBet(SCENARIO.upUserLeading, 90_000, NOW)
    const after = record(SCENARIO.upUserLeading)

    expect(toListItem(after).trading?.price?.current).toBe(90_000)
    expect(toDetail(after).trading.price?.current).toBe(90_000)
    expect(toBetItems(after, false).some((bet) => bet.price_with_vat === 90_000)).toBe(true)
  })

  it('повторная ставка изменяет свою, а не добавляет вторую', () => {
    // Контракт не даёт эндпоинта изменения ставки, а задание предполагает действие
    // «Изменить ставку». Иначе один перевозчик занимал бы несколько мест в рейтинге.
    const countOwn = () =>
      record(SCENARIO.upUserLeading).bets.filter(
        (bet) => bet.participant.subscriberId === CURRENT_USER.subscriberId,
      ).length

    const before = countOwn()
    placeBet(SCENARIO.upUserLeading, 90_000, NOW)
    placeBet(SCENARIO.upUserLeading, 95_000, NOW)

    expect(countOwn()).toBe(before)
    expect(record(SCENARIO.upUserLeading).price.current).toBe(95_000)
  })

  it('цены без НДС пересчитываются от цены с НДС', () => {
    placeBet(SCENARIO.upUserLeading, 120_000, NOW)
    const price = toDetail(record(SCENARIO.upUserLeading)).trading.price

    expect(price?.current).toBe(120_000)
    expect(price?.current_no_vat).toBe(100_000)
  })
})

describe('пересчёт мест и торговых статусов', () => {
  it('ставка выводит пользователя в лидеры, а прежний лидер становится Losing', () => {
    // Аукцион на понижение: пользователь перебит, ставит ниже и забирает первое место.
    const auction = record(SCENARIO.downUserLosing)
    expect(tradingStatusOf(auction)).toBe('Losing')

    placeBet(SCENARIO.downUserLosing, 130_000, NOW)
    const after = record(SCENARIO.downUserLosing)

    expect(tradingStatusOf(after)).toBe('Leading')

    const items = toBetItems(after, false)
    const own = items.find((bet) => bet.subscriber_id === CURRENT_USER.subscriberId)
    const rival = items.find((bet) => bet.subscriber_id !== CURRENT_USER.subscriberId)

    expect(own?.place).toBe(1)
    expect(rival?.place).toBe(2)
  })

  it('места пересчитываются у всех ставок, а не только у своей', () => {
    placeBet(SCENARIO.downUserLosing, 130_000, NOW)
    const places = toBetItems(record(SCENARIO.downUserLosing), false).map((bet) => bet.place)

    expect([...places].sort()).toEqual([1, 2])
  })

  it('в аукционе на повышение лидирует наибольшая цена', () => {
    placeBet(SCENARIO.upUserLeading, 100_000, NOW)
    const items = toBetItems(record(SCENARIO.upUserLeading), false)
    const leader = items.find((bet) => bet.place === 1)

    expect(leader?.price_with_vat).toBe(100_000)
  })

  it('своя ставка отражается в trading.your детальной', () => {
    placeBet(SCENARIO.upUserLeading, 100_000, NOW)
    const your = toDetail(record(SCENARIO.upUserLeading)).trading.your

    expect(your?.bet).toBe(true)
    expect(your?.last_bet_with_vat).toBe(100_000)
    // last_bet без НДС — рядом есть отдельное поле с НДС, значит база здесь без него.
    expect(your?.last_bet).toBe(83_333.33)
  })

  it('пользователь без ставок — NotParticipating, но your сообщает «ставки нет»', () => {
    // `your: null` означает «сервис не сообщил», и это не то же самое, что «ставки нет».
    // Пока мок отдавал `null` всякий раз, когда своей ставки не было, карточка списка
    // писала «Ставка неизвестна» почти везде, а детальная на тот же аукцион —
    // «Вы ещё не делали ставок».
    const auction = record(SCENARIO.fixPriceNoBets)

    expect(tradingStatusOf(auction)).toBe('NotParticipating')
    expect(toListItem(auction).trading?.your).toEqual({ bet: false, last_bet: null })
  })

  it('без блока торгов your равен null — состояние «неизвестно» сохраняется', () => {
    // Единственный случай, где `null` уместен: данных торгов нет целиком.
    const auction = record(SCENARIO.requestWithoutPrice)

    expect(toListItem(auction).trading?.price).toBeNull()
    expect(toListItem(auction).trading?.your).toBeNull()
  })

  it('признак участия одинаков в проекции и в отборе', () => {
    // Расхождение здесь означало бы карточку «участвую», которой нет в выборке
    // по фильтру «Я участвую в торгах».
    for (const uuid of [
      SCENARIO.upUserLeading,
      SCENARIO.fixPriceNoBets,
      SCENARIO.withRejectedBets,
      SCENARIO.finishedUserWon,
    ]) {
      const auction = record(uuid)
      expect(toListItem(auction).trading?.is_bidder).toBe(isBidderOf(auction))
      expect(toDetail(auction).trading.is_bidder).toBe(isBidderOf(auction))
    }
  })
})

describe('валидация: ответ 422 по правилам ставки', () => {
  it('цена не больше нуля отвергается', () => {
    const outcome = placeBet(SCENARIO.upUserLeading, 0, NOW)

    expect(outcome).toEqual({
      kind: 'invalid',
      violations: [
        { field: 'price', message: 'Цена должна быть больше нуля', code: 'not_positive' },
      ],
    })
  })

  it('в аукционе на повышение ставка ниже текущей отвергается', () => {
    const outcome = placeBet(SCENARIO.upUserLeading, 10_000, NOW)

    expect(outcome.kind).toBe('invalid')
    if (outcome.kind !== 'invalid') return
    expect(outcome.violations[0]?.code).toBe('below_min')
  })

  it('нарушение шага отвергается', () => {
    const auction = record(SCENARIO.upUserLeading)
    const current = auction.price.current ?? 0
    const step = auction.price.step ?? 0
    const outcome = placeBet(SCENARIO.upUserLeading, current + step + 1, NOW)

    expect(outcome.kind).toBe('invalid')
    if (outcome.kind !== 'invalid') return
    expect(outcome.violations[0]?.code).toBe('step_mismatch')
  })

  it('цена выше максимума отвергается', () => {
    const outcome = placeBet(SCENARIO.upUserLeading, 1_000_000, NOW)

    expect(outcome.kind).toBe('invalid')
    if (outcome.kind !== 'invalid') return
    expect(outcome.violations[0]?.code).toBe('above_max')
  })

  it('запрет ставок даёт отдельный код нарушения', () => {
    const outcome = placeBet(SCENARIO.betsForbidden, 100_000, NOW)

    expect(outcome.kind).toBe('invalid')
    if (outcome.kind !== 'invalid') return
    expect(outcome.violations[0]?.code).toBe('bets_forbidden')
  })

  it('завершённые торги не принимают ставку, даже если флаг разрешает', () => {
    // Согласованность набора: `can_set_bet` считается от статуса и времени окончания,
    // и та же проверка стоит в мутации. Иначе форма открывалась бы там,
    // где ставка всё равно не пройдёт.
    const outcome = placeBet(SCENARIO.finishedUserWon, 300_000, NOW)

    expect(outcome.kind).toBe('invalid')
    if (outcome.kind !== 'invalid') return
    expect(outcome.violations[0]?.code).toBe('bets_forbidden')
    expect(toDetail(record(SCENARIO.finishedUserWon)).trading.can_set_bet).toBe(false)
  })

  it('отклонённая ставка не меняет состояние', () => {
    const priceBefore = record(SCENARIO.upUserLeading).price.current
    const betsBefore = record(SCENARIO.upUserLeading).bets.length

    placeBet(SCENARIO.upUserLeading, 0, NOW)

    expect(record(SCENARIO.upUserLeading).price.current).toBe(priceBefore)
    expect(record(SCENARIO.upUserLeading).bets).toHaveLength(betsBefore)
  })
})

describe('состояния ошибок', () => {
  it('неизвестный uuid — not-found', () => {
    expect(placeBet('нет-такого', 100_000, NOW)).toEqual({ kind: 'not-found' })
  })

  it('сценарные аукционы отдают заданные отказы', () => {
    expect(placeBet(SCENARIO.alwaysNotFound, 100_000, NOW).kind).toBe('not-found')
    expect(placeBet(SCENARIO.alwaysUnavailable, 100_000, NOW).kind).toBe('unavailable')
  })
})

describe('продление торгов', () => {
  it('время окончания сдвигается, если до него осталось меньше prolong_after_bet', () => {
    const auction = record(SCENARIO.upUserLeading)
    auction.settings.prolongAfterBet = 10
    auction.stopTime = new Date(NOW.getTime() + 60_000).toISOString()

    placeBet(SCENARIO.upUserLeading, 90_000, NOW)

    const stopTime = new Date(record(SCENARIO.upUserLeading).stopTime)
    expect(stopTime.getTime()).toBe(NOW.getTime() + 10 * 60_000)
  })

  it('время не сокращается, если запас больше продления', () => {
    const auction = record(SCENARIO.upUserLeading)
    auction.settings.prolongAfterBet = 10
    const far = new Date(NOW.getTime() + 5 * 3_600_000).toISOString()
    auction.stopTime = far

    placeBet(SCENARIO.upUserLeading, 90_000, NOW)

    expect(record(SCENARIO.upUserLeading).stopTime).toBe(far)
  })
})

describe('детерминированность набора', () => {
  it('пересоздание с тем же временем даёт тот же набор', () => {
    const first = toListItem(record(SCENARIO.upUserLeading))
    resetStore(NOW)
    const second = toListItem(record(SCENARIO.upUserLeading))

    expect(second).toEqual(first)
  })

  it('сценарные аукционы присутствуют все', () => {
    for (const uuid of Object.values(SCENARIO)) {
      expect(findRecord(uuid), `аукцион ${uuid} должен быть в наборе`).toBeDefined()
    }
  })
})
