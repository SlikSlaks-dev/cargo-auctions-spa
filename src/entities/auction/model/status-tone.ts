import type { AuctionStatus, TradingStatus } from '@/shared/contract/enums'
import type { BadgeTone } from '@/shared/ui/badge'

/**
 * Сопоставление статусов с тоном значка.
 *
 * Живёт в слое сущности, а не в `shared/ui`: какой статус считать тревожным — знание
 * про домен, а не про внешний вид. Значок умеет только «нейтрально, информация, успех,
 * предупреждение, опасность»; какому статусу что соответствует, решает предметная область.
 *
 * `satisfies Record<Union, BadgeTone>` даёт исчерпывающую проверку: новое значение
 * в контракте не соберётся, пока ему не назначат тон.
 */

export const AUCTION_STATUS_TONE = {
  Planning: 'neutral',
  Auction: 'info',
  DeterminateWinner: 'warning',
  WaitDeal: 'warning',
  InProgress: 'info',
  Finished: 'neutral',
  Stopped: 'neutral',
  Canceled: 'danger',
  Unknown: 'neutral',
} satisfies Record<AuctionStatus, BadgeTone>

/**
 * Торговый статус пользователя. «Перебит» — единственное состояние, требующее действия,
 * поэтому оно красное; лидирование и победа зелёные, остальное нейтрально.
 */
export const TRADING_STATUS_TONE = {
  NotParticipating: 'neutral',
  Leading: 'success',
  Losing: 'danger',
  OnPending: 'warning',
  Confirmed: 'success',
  ChoosingWinner: 'warning',
  Winner: 'success',
  Accepted: 'success',
  Unknown: 'neutral',
} satisfies Record<TradingStatus, BadgeTone>
