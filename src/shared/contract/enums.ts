import type { components } from './generated'

type Schemas = components['schemas']

export type AuctionType = Schemas['AuctionType']
export type AuctionStatus = Schemas['AuctionStatus']
export type TradingStatus = Schemas['TradingStatus']
export type BidMeasurementType = Schemas['BidMeasurementType']
export type OperationType = Schemas['OperationType']
export type PaymentDelayType = NonNullable<Schemas['PaymentDelayType']>

/**
 * Значения, допустимые в фильтрах. Выведены из типа запроса, а не перечислены руками,
 * потому что контракт сужает наборы: `auc_type` в фильтре не принимает `Unknown`,
 * хотя ответ его отдаёт.
 */
export type AuctionTypeFilter = NonNullable<Schemas['AuctionListRequest']['auc_type']>[number]
export type TradingStatusFilter = NonNullable<Schemas['AuctionListRequest']['status']>[number]

/*
 * Подписи заданы через `satisfies Record<Union, string>`: если контракт получит новое
 * enum-значение, кодогенерация расширит union и сборка упадёт здесь, на отсутствующем
 * ключе. Списки значений выводятся из подписей, поэтому рассинхронизироваться не могут.
 */

export const AUCTION_TYPE_LABEL = {
  Request: 'Заявочный',
  Up: 'На повышение',
  Down: 'На понижение',
  FixPrice: 'Фиксированная цена',
  Unknown: 'Неизвестный тип',
} satisfies Record<AuctionType, string>

export const AUCTION_STATUS_LABEL = {
  Planning: 'Планирование',
  Auction: 'Идут торги',
  DeterminateWinner: 'Определение победителя',
  WaitDeal: 'Ожидание сделки',
  InProgress: 'В работе',
  Finished: 'Завершён',
  Stopped: 'Остановлен',
  Canceled: 'Отменён',
  Unknown: 'Неизвестный статус',
} satisfies Record<AuctionStatus, string>

export const TRADING_STATUS_LABEL = {
  NotParticipating: 'Не участвует',
  Leading: 'Лидирует',
  Losing: 'Перебит',
  // Три значения ниже присутствуют в enum схемы, но отсутствуют в её же описании,
  // где перечислены только пять статусов. Подписи предположительные.
  OnPending: 'На рассмотрении',
  ChoosingWinner: 'Выбор победителя',
  Accepted: 'Принят',
  Confirmed: 'Подтверждён',
  Winner: 'Победитель',
  Unknown: 'Неизвестный статус',
} satisfies Record<TradingStatus, string>

export const BID_MEASUREMENT_LABEL = {
  PerRoute: 'За рейс',
  PerKm: 'За км',
  Unknown: 'Не указано',
} satisfies Record<BidMeasurementType, string>

export const OPERATION_TYPE_LABEL = {
  Loading: 'Погрузка',
  Unloading: 'Выгрузка',
  Unknown: 'Не указано',
} satisfies Record<OperationType, string>

export const PAYMENT_DELAY_LABEL = {
  CalendarDays: 'календарных дней',
  WorkDays: 'рабочих дней',
  Unknown: 'дней',
} satisfies Record<PaymentDelayType, string>

/**
 * Приведение к непустому кортежу нужно для `z.enum`, который требует минимум одно
 * значение на уровне типа. Пустым результат быть не может — ключи берутся из литерала.
 */
function valuesOf<T extends string>(labels: Record<T, string>): [T, ...T[]] {
  return Object.keys(labels) as [T, ...T[]]
}

export const AUCTION_TYPES = valuesOf(AUCTION_TYPE_LABEL)
export const AUCTION_STATUSES = valuesOf(AUCTION_STATUS_LABEL)
export const TRADING_STATUSES = valuesOf(TRADING_STATUS_LABEL)
export const BID_MEASUREMENT_TYPES = valuesOf(BID_MEASUREMENT_LABEL)
export const OPERATION_TYPES = valuesOf(OPERATION_TYPE_LABEL)
export const PAYMENT_DELAY_TYPES = valuesOf(PAYMENT_DELAY_LABEL)

/**
 * Числовые коды статусов.
 *
 * Нужны потому, что фильтры `statuses` и `mobile_statuses` принимают числа, а ответы
 * приходят строками. Соответствие восстановлено из текстовых описаний схемы —
 * машиночитаемой таблицы контракт не даёт.
 *
 * Важно: описание `statuses` заявляет диапазон «1–7», хотя `AuctionStatus` содержит
 * восемь значений. Код 8 для `Canceled` выведен по порядку перечисления, поэтому
 * фильтрация по отменённым аукционам остаётся под вопросом к команде.
 */
export const AUCTION_STATUS_CODE = {
  Planning: 1,
  Auction: 2,
  DeterminateWinner: 3,
  WaitDeal: 4,
  InProgress: 5,
  Finished: 6,
  Stopped: 7,
  Canceled: 8,
  Unknown: null,
} satisfies Record<AuctionStatus, number | null>

/**
 * Описание `TradingStatus` документирует коды только для пяти значений из девяти.
 * Для `OnPending`, `ChoosingWinner` и `Accepted` числового кода в схеме нет, поэтому
 * отфильтровать их через `mobile_statuses` невозможно — только строками через `status`.
 */
export const TRADING_STATUS_CODE = {
  NotParticipating: 1,
  Leading: 2,
  Losing: 3,
  Winner: 4,
  Confirmed: 5,
  OnPending: null,
  ChoosingWinner: null,
  Accepted: null,
  Unknown: null,
} satisfies Record<TradingStatus, number | null>

function invert<T extends string>(codes: Record<T, number | null>): ReadonlyMap<number, T> {
  const entries = Object.entries(codes) as [T, number | null][]
  return new Map(
    entries
      .filter((entry): entry is [T, number] => entry[1] !== null)
      .map(([key, code]) => [code, key]),
  )
}

const CODE_TO_AUCTION_STATUS = invert(AUCTION_STATUS_CODE)
const CODE_TO_TRADING_STATUS = invert(TRADING_STATUS_CODE)

/** Числовой код статуса аукциона для фильтра `statuses`; `null` — кода в схеме нет. */
export function auctionStatusToCode(status: AuctionStatus): number | null {
  return AUCTION_STATUS_CODE[status]
}

/** Числовой код торгового статуса для фильтра `mobile_statuses`; `null` — кода нет. */
export function tradingStatusToCode(status: TradingStatus): number | null {
  return TRADING_STATUS_CODE[status]
}

/** Обратное преобразование. Неизвестный код сводится к `Unknown`, а не к ошибке. */
export function codeToAuctionStatus(code: number): AuctionStatus {
  return CODE_TO_AUCTION_STATUS.get(code) ?? 'Unknown'
}

export function codeToTradingStatus(code: number): TradingStatus {
  return CODE_TO_TRADING_STATUS.get(code) ?? 'Unknown'
}
