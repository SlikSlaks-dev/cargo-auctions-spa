import type { Equal, Expect } from '../lib/type-assert'

import type { components } from './generated'

type Schemas = components['schemas']

export type AuctionType = Schemas['AuctionType']
export type AuctionStatus = Schemas['AuctionStatus']
export type TradingStatus = Schemas['TradingStatus']
export type BidMeasurementType = Schemas['BidMeasurementType']
export type OperationType = Schemas['OperationType']
export type PaymentDelayType = NonNullable<Schemas['PaymentDelayType']>

/**
 * Значения, допустимые в фильтрах. Выведены из типа запроса, а не из типа ответа,
 * потому что контракт сужает наборы на записи: `auc_type` в фильтре не принимает
 * `Unknown`, хотя ответ его отдаёт. Отправить лишнее значение — это 422.
 */
export type AuctionTypeFilter = NonNullable<Schemas['AuctionListRequest']['auc_type']>[number]
export type TradingStatusFilter = NonNullable<Schemas['AuctionListRequest']['status']>[number]

/*
 * Перечисления значений заданы литеральными кортежами, а не выведены через
 * `Object.keys`: `Object.keys` по типизации возвращает `string[]`, и превращение его
 * в кортеж значений union потребовало бы приведения типа. Приведение здесь было бы
 * необязательным — вместо него рядом с каждым кортежем стоит утверждение `Equal`,
 * которое падает на компиляции и при пропущенном значении, и при лишнем.
 *
 * Подписи дополнительно закрыты `satisfies Record<Union, string>`: если контракт
 * получит новое значение, не соберётся и кортеж, и таблица подписей.
 */

export const AUCTION_TYPES = ['Request', 'Up', 'Down', 'FixPrice', 'Unknown'] as const
export type _AuctionTypesComplete = Expect<Equal<(typeof AUCTION_TYPES)[number], AuctionType>>

export const AUCTION_STATUSES = [
  'Planning',
  'Auction',
  'DeterminateWinner',
  'WaitDeal',
  'InProgress',
  'Finished',
  'Stopped',
  'Canceled',
  'Unknown',
] as const
export type _AuctionStatusesComplete = Expect<
  Equal<(typeof AUCTION_STATUSES)[number], AuctionStatus>
>

export const TRADING_STATUSES = [
  'NotParticipating',
  'Leading',
  'Losing',
  'OnPending',
  'Confirmed',
  'ChoosingWinner',
  'Winner',
  'Accepted',
  'Unknown',
] as const
export type _TradingStatusesComplete = Expect<
  Equal<(typeof TRADING_STATUSES)[number], TradingStatus>
>

export const BID_MEASUREMENT_TYPES = ['PerRoute', 'PerKm', 'Unknown'] as const
export type _BidMeasurementComplete = Expect<
  Equal<(typeof BID_MEASUREMENT_TYPES)[number], BidMeasurementType>
>

export const OPERATION_TYPES = ['Loading', 'Unloading', 'Unknown'] as const
export type _OperationTypesComplete = Expect<Equal<(typeof OPERATION_TYPES)[number], OperationType>>

export const PAYMENT_DELAY_TYPES = ['CalendarDays', 'WorkDays', 'Unknown'] as const
export type _PaymentDelayComplete = Expect<
  Equal<(typeof PAYMENT_DELAY_TYPES)[number], PaymentDelayType>
>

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
 * Выдумывать коды нельзя: это отправка значения, которого контракт не определяет.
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

/**
 * Обратная таблица строится обходом кортежа значений, а не через `Object.entries`:
 * `Object.entries` теряет типы ключей и потребовал бы приведения.
 */
function invertCodes<T extends string>(
  values: readonly T[],
  codes: Record<T, number | null>,
): ReadonlyMap<number, T> {
  const pairs: [number, T][] = []

  for (const value of values) {
    const code = codes[value]
    if (code !== null) pairs.push([code, value])
  }

  return new Map(pairs)
}

const CODE_TO_AUCTION_STATUS = invertCodes(AUCTION_STATUSES, AUCTION_STATUS_CODE)
const CODE_TO_TRADING_STATUS = invertCodes(TRADING_STATUSES, TRADING_STATUS_CODE)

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
