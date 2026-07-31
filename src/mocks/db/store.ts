import { checkBetPrice, BET_VIOLATION_MESSAGE } from '@/shared/contract/bet-rules'

import { betBoundsOf, canSetBetOf } from './project'
import { buildAuctions, CURRENT_USER_PARTICIPANT } from './seed'
import type { AuctionRecord, BetRecord } from './model'

/**
 * Состояние мок-«бэкенда».
 *
 * Задание требует, чтобы моки «реально меняли состояние после mutations». Поэтому здесь
 * не заготовленные ответы, а изменяемый набор записей: установка ставки правит текущую
 * цену, историю ставок и время окончания торгов, а места в рейтинге и торговые статусы
 * пересчитываются проекциями от этих данных.
 */

export type ValidationViolation = {
  field: string
  message: string
  code: string
}

export type PlaceBetOutcome =
  | { kind: 'accepted'; bet: BetRecord }
  | { kind: 'not-found' }
  | { kind: 'unavailable' }
  | { kind: 'unauthorized' }
  | { kind: 'invalid'; violations: ValidationViolation[] }

let records: AuctionRecord[] = []
let nextBetId = 10_000

/** Пересоздаёт набор данных. Вызывается при старте и между тестами. */
export function resetStore(now: Date = new Date()): void {
  records = buildAuctions(now)
  nextBetId = 10_000
}

function ensureSeeded(): void {
  if (records.length === 0) resetStore()
}

export function allRecords(): readonly AuctionRecord[] {
  ensureSeeded()
  return records
}

export function findRecord(auctionUuid: string): AuctionRecord | undefined {
  ensureSeeded()
  return records.find((record) => record.orderUid === auctionUuid)
}

/** Лучшая активная ставка задаёт текущую цену: выше для повышения, ниже для остальных. */
function bestActivePrice(record: AuctionRecord): number | null {
  const active = record.bets.filter((bet) => !bet.isRejected)
  if (active.length === 0) return null

  const prices = active.map((bet) => bet.priceWithVat)
  return record.aucType === 'Up' ? Math.max(...prices) : Math.min(...prices)
}

/**
 * Установка ставки.
 *
 * Контракт не даёт эндпоинта изменения ставки — только `POST /bets`. При этом задание
 * предполагает действие «Изменить ставку». Поэтому повторная ставка того же участника
 * трактуется как изменение существующей, а не как вторая ставка: иначе один перевозчик
 * занимал бы несколько мест в рейтинге, а поле `your` стало бы неоднозначным.
 * Это допущение, отправленное вопросом команде.
 */
export function placeBet(
  auctionUuid: string,
  price: number,
  now: Date = new Date(),
): PlaceBetOutcome {
  const record = findRecord(auctionUuid)

  if (record === undefined) return { kind: 'not-found' }
  if (record.failure === 'not-found') return { kind: 'not-found' }
  if (record.failure === 'unauthorized') return { kind: 'unauthorized' }
  if (record.failure === 'unavailable') return { kind: 'unavailable' }

  // Та же проверка, что уходит в ответ: иначе форма открывалась бы там,
  // где мутация всё равно вернёт 422, и наоборот.
  if (!canSetBetOf(record, now)) {
    return {
      kind: 'invalid',
      violations: [
        {
          field: 'price',
          message: 'Ставки по этому аукциону закрыты',
          code: 'bets_forbidden',
        },
      ],
    }
  }

  const violation = checkBetPrice(price, betBoundsOf(record))

  if (violation !== null) {
    return {
      kind: 'invalid',
      violations: [{ field: 'price', message: BET_VIOLATION_MESSAGE[violation], code: violation }],
    }
  }

  const existing = record.bets.find(
    (bet) =>
      !bet.isRejected && bet.participant.subscriberId === CURRENT_USER_PARTICIPANT.subscriberId,
  )

  let bet: BetRecord

  if (existing === undefined) {
    bet = {
      id: nextBetId,
      createdAt: now.toISOString(),
      participant: CURRENT_USER_PARTICIPANT,
      priceWithVat: price,
      isRejected: false,
      isCounter: false,
      cancelReason: '',
      transporterComment: null,
      runNumber: 0,
      vatRate: '20',
      paymentType: 'Безналичный',
    }
    nextBetId += 1
    record.bets.push(bet)
  } else {
    existing.priceWithVat = price
    existing.createdAt = now.toISOString()
    bet = existing
  }

  record.price.current = bestActivePrice(record)

  // Продление торгов после ставки — поле `settings.prolong_after_bet` из контракта.
  const prolongMinutes = record.settings.prolongAfterBet
  if (prolongMinutes !== null) {
    const stopTime = new Date(record.stopTime)
    const minimumStop = new Date(now.getTime() + prolongMinutes * 60_000)
    if (minimumStop > stopTime) {
      record.stopTime = minimumStop.toISOString()
    }
  }

  return { kind: 'accepted', bet }
}
