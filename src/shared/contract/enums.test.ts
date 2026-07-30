import { describe, expect, it } from 'vitest'

import {
  AUCTION_STATUS_CODE,
  AUCTION_STATUS_LABEL,
  AUCTION_STATUSES,
  AUCTION_TYPES,
  auctionStatusToCode,
  codeToAuctionStatus,
  codeToTradingStatus,
  TRADING_STATUS_CODE,
  TRADING_STATUSES,
  tradingStatusToCode,
  type AuctionStatus,
  type TradingStatus,
} from './enums'

describe('списки значений', () => {
  it('выводятся из подписей и не содержат пустых', () => {
    for (const status of AUCTION_STATUSES) {
      expect(AUCTION_STATUS_LABEL[status]).toBeTruthy()
    }
  })

  it('соответствуют enum-ам схемы по составу', () => {
    // Наборы зафиксированы намеренно: если контракт изменится, кодогенерация расширит
    // union, `satisfies Record<Union, string>` не соберётся, и тест укажет, что менялось.
    expect(AUCTION_TYPES).toEqual(['Request', 'Up', 'Down', 'FixPrice', 'Unknown'])
    expect(AUCTION_STATUSES).toHaveLength(9)
    expect(TRADING_STATUSES).toHaveLength(9)
  })
})

describe('коды статуса аукциона', () => {
  it('покрывают все значения кроме Unknown', () => {
    const withoutCode = AUCTION_STATUSES.filter((status) => AUCTION_STATUS_CODE[status] === null)
    expect(withoutCode).toEqual(['Unknown'])
  })

  it('преобразуются в обе стороны', () => {
    for (const status of AUCTION_STATUSES) {
      const code = auctionStatusToCode(status)
      if (code === null) continue
      expect(codeToAuctionStatus(code)).toBe(status)
    }
  })

  it('Canceled имеет код 8, хотя описание фильтра заявляет диапазон 1–7', () => {
    // Расхождение самой схемы: `statuses` описан как «числовые значения: 1–7»,
    // но AuctionStatus содержит восемь значений. Тест фиксирует принятое допущение.
    expect(auctionStatusToCode('Canceled')).toBe(8)
  })

  it('неизвестный код сводится к Unknown, а не падает', () => {
    expect(codeToAuctionStatus(0)).toBe('Unknown')
    expect(codeToAuctionStatus(99)).toBe('Unknown')
    expect(codeToAuctionStatus(-1)).toBe('Unknown')
  })

  it('Unknown не имеет числового кода', () => {
    expect(auctionStatusToCode('Unknown')).toBeNull()
  })
})

describe('коды торгового статуса', () => {
  it('документированы только для пяти значений из девяти', () => {
    // Схема перечисляет коды 1–5 в описании TradingStatus, но сам enum содержит
    // девять значений. Три из них отфильтровать через mobile_statuses невозможно.
    const withoutCode = TRADING_STATUSES.filter((status) => TRADING_STATUS_CODE[status] === null)
    expect(withoutCode).toEqual(['OnPending', 'ChoosingWinner', 'Accepted', 'Unknown'])
  })

  it('Winner имеет код 4, а не следующий по порядку перечисления', () => {
    // В enum порядок NotParticipating, Leading, Losing, OnPending, Confirmed,
    // ChoosingWinner, Winner… — по позиции Winner был бы 7. Коды берутся из описания.
    expect(tradingStatusToCode('Winner')).toBe(4)
    expect(tradingStatusToCode('Confirmed')).toBe(5)
  })

  it('преобразуются в обе стороны для документированных кодов', () => {
    for (const status of TRADING_STATUSES) {
      const code = tradingStatusToCode(status)
      if (code === null) continue
      expect(codeToTradingStatus(code)).toBe(status)
    }
  })

  it('неизвестный код сводится к Unknown', () => {
    expect(codeToTradingStatus(6)).toBe('Unknown')
    expect(codeToTradingStatus(0)).toBe('Unknown')
  })
})

describe('коды не пересекаются между наборами', () => {
  it('одно и то же число означает разное в statuses и mobile_statuses', () => {
    // Наглядная причина, почему нужны две отдельные таблицы: код 4 — это
    // «ожидание сделки» для аукциона и «победитель» для пользователя.
    const auctionStatus: AuctionStatus = codeToAuctionStatus(4)
    const tradingStatus: TradingStatus = codeToTradingStatus(4)
    expect(auctionStatus).toBe('WaitDeal')
    expect(tradingStatus).toBe('Winner')
  })
})
