import { z } from 'zod'

import {
  AUCTION_STATUSES,
  AUCTION_TYPES,
  BID_MEASUREMENT_TYPES,
  OPERATION_TYPES,
  PAYMENT_DELAY_TYPES,
  TRADING_STATUSES,
} from './enums'

/**
 * Политика разбора ответов.
 *
 * Схемы верны контракту в части обязательности и nullable: где в OpenAPI поле не входит
 * в `required` — здесь `.optional()`, где объявлено `nullable` — здесь `.nullable()`.
 * Единственное сознательное отступление — enum-поля: они разбираются через `.catch()`
 * со сведением незнакомого значения к `Unknown`.
 *
 * Причина отступления в самой схеме, а не в желании быть терпимее:
 *
 *   — `TradingStatus` описан тремя несовпадающими наборами: девять значений в enum,
 *     шесть в его же описании и шесть в инлайновом enum поля `status_mobile` списка,
 *     при этом фильтр `status` принимает все девять;
 *   — `auc_type` в фильтре не принимает `Unknown`, хотя ответ его отдаёт;
 *   — `statuses` описан как «1–7» при восьми значениях `AuctionStatus`.
 *
 * В такой ситуации падать на незнакомом значении означало бы ломать страницу из-за
 * легального ответа бэкенда. `Unknown` для этого и предусмотрен в самих enum-ах.
 *
 * Ошибки структуры при этом НЕ подавляются: если придёт объект вместо числа, разбор
 * не пройдёт, и ошибка всплывёт на слое запроса. Глобального `.catch()` на ответ нет
 * намеренно — он превратил бы сломанный контракт в пустой экран без диагностики.
 */

export const aucTypeSchema = z.enum(AUCTION_TYPES).catch('Unknown')
export const auctionStatusSchema = z.enum(AUCTION_STATUSES).catch('Unknown')
export const bidMeasurementTypeSchema = z.enum(BID_MEASUREMENT_TYPES).catch('Unknown')
export const operationTypeSchema = z.enum(OPERATION_TYPES).catch('Unknown')
export const paymentDelayTypeSchema = z.enum(PAYMENT_DELAY_TYPES).catch('Unknown')

/**
 * Торговый статус разбирается по полному набору из девяти значений — в том числе там,
 * где контракт объявляет узкий инлайновый enum из шести. Схема шире контракта осознанно:
 * принять значение, которое фильтр умеет запрашивать, дешевле, чем упасть на нём.
 */
export const tradingStatusSchema = z.enum(TRADING_STATUSES).catch('Unknown')

/**
 * Дата-время. В детальной схеме поля объявлены как `date-time`, а в списке те же самые
 * `cargo_date` и `created_at` — просто `string`, без формата. Поэтому на уровне разбора
 * это строка: приведение к `Date` живёт в мапперах, где известен контекст.
 */
export const dateTimeSchema = z.string()
