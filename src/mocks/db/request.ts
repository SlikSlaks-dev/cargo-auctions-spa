import { z } from 'zod'

import { TRADING_STATUSES, type AuctionTypeFilter } from '@/shared/contract/enums'
import type { components } from '@/shared/contract/generated'
import type { Assignable, Equal, Expect } from '@/shared/lib/type-assert'

/**
 * Разбор входящих запросов.
 *
 * Мок валидирует вход сам, а не доверяет клиенту. Причина не в аккуратности: правило
 * допустимой цены в контракте отсутствует и реализовано по допущению, поэтому клиентская
 * проверка — догадка. Единственный способ сделать путь 422 воспроизводимым и осмысленным
 * состоит в том, чтобы сервер проверял вход независимо. Совпадать эти проверки не обязаны.
 */

const dateTime = z.string()
const flag = z.boolean()
const money = z.number()

/** Набор значений `auc_type` в фильтре уже, чем в ответе: `Unknown` контракт не принимает. */
const aucTypeFilter = z.enum(['Request', 'Up', 'Down', 'FixPrice'])
export type _AucTypeFilterMatchesContract = Expect<
  Equal<z.infer<typeof aucTypeFilter>, AuctionTypeFilter>
>

export const listQuerySchema = z.object({
  page: z.number().int().optional(),
  per_page: z.number().int().optional(),
  is_oldest: flag.optional(),
  sort: z
    .record(z.string(), z.enum(['asc', 'desc']))
    .nullable()
    .optional(),

  cargo_num: z.string().optional(),
  auc_type: z.array(aucTypeFilter).optional(),
  status: z.array(z.enum(TRADING_STATUSES)).optional(),
  statuses: z.array(z.number().int()).optional(),
  mobile_statuses: z.array(z.number().int()).optional(),

  load_city: z.string().optional(),
  load_gc_id: z.number().int().optional(),
  unload_city: z.string().optional(),
  unload_gc_id: z.number().int().optional(),

  load_date_from: dateTime.optional(),
  load_date_to: dateTime.optional(),
  unload_date_from: dateTime.optional(),
  unload_date_to: dateTime.optional(),
  create_date_from: dateTime.optional(),
  create_date_to: dateTime.optional(),
  start_time_from: dateTime.optional(),
  start_time_to: dateTime.optional(),
  stop_time_from: dateTime.optional(),
  stop_time_to: dateTime.optional(),

  is_available: flag.optional(),
  is_favorite: flag.optional(),
  is_bidder: flag.optional(),
  is_international_shipment: flag.optional(),

  current_price_from: money.nullable().optional(),
  current_price_to: money.nullable().optional(),
  price_per_km_from: money.nullable().optional(),
  price_per_km_to: money.nullable().optional(),
  weight_from: money.optional(),
  weight_to: money.optional(),
  volume_from: money.optional(),
  volume_to: money.optional(),

  body_types: z.array(z.string()).optional(),
  customer: z.string().optional(),
})

export type ListQuery = z.infer<typeof listQuerySchema>

/**
 * Проверка идёт в сторону «контракт присваивается разобранному запросу»: схема обязана
 * уметь представить всё, что контракт разрешает прислать.
 *
 * Обратное направление при `exactOptionalPropertyTypes` невыполнимо и проверять его
 * бессмысленно: Zod выводит необязательное поле как `page?: number | undefined`,
 * а контракт объявляет `page?: number`. Разница чисто представленческая — «ключа нет»
 * против «ключ есть со значением undefined», — и к соответствию контракту отношения
 * не имеет.
 */
export type _ListQueryFitsContract = Expect<
  Assignable<components['schemas']['AuctionListRequest'], ListQuery>
>

/**
 * Тело установки ставки. В контракте — единственное обязательное поле `price` с типом
 * `number` и правилом «> 0» только в описании; ограничения `minimum` в схеме нет,
 * поэтому проверку на положительность делает уже логика ставки, а не разбор.
 */
export const setBetSchema = z.object({
  price: z.number(),
})

export type _SetBetFitsContract = Expect<
  Equal<z.infer<typeof setBetSchema>, components['schemas']['SetBetRequest']>
>
