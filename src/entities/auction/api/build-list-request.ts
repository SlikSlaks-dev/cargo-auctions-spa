import { findCityByName } from '@/shared/config/cities'
import { auctionStatusToCode } from '@/shared/contract/enums'
import type { components } from '@/shared/contract/generated'

import type { AuctionListFilters } from '../model/list-filters'

/**
 * Сборка тела `POST /auctions/list` из фильтров.
 *
 * Отдельный модуль, потому что здесь сходятся три ловушки контракта, и каждая
 * стоит неверного списка на экране без единой ошибки в консоли:
 *
 * 1. **Инвертированное именование.** В запросе `status` — торговый статус
 *    пользователя, `statuses` — статус аукциона. В ответе наоборот: `trading.status` —
 *    статус аукциона, `trading.status_mobile` — пользователя. Соответствие задаётся
 *    таблицей ниже и закрыто тестом; полагаться на интуицию здесь нельзя.
 * 2. **Разные представления одного значения.** Статус аукциона уходит числами,
 *    торговый статус — строками, хотя приходят оба строками.
 * 3. **Пустое против отсутствующего.** Необязательные поля не отправляются вовсе:
 *    `null` в фильтре контракт местами допускает, но его смысл не описан, а пустая
 *    строка в `cargo_num` — это фильтр «номер содержит пустую строку».
 *
 * Результат типизирован телом запроса из контракта, поэтому опечатка в имени поля —
 * ошибка компиляции.
 */

type AuctionListRequest = components['schemas']['AuctionListRequest']

/**
 * Календарная дата из адреса — это сутки, а контракт ждёт момент времени.
 * Нижняя граница берётся началом дня, верхняя — последней секундой: иначе фильтр
 * «по 5 марта» отбрасывал бы всё, что грузится 5 марта после полуночи.
 *
 * Смещение берётся у самой даты, а не у текущего момента: между «сегодня» и границей
 * фильтра может лежать переход на летнее время.
 */
function toIsoMoment(day: string, edge: 'start' | 'end'): string | undefined {
  const [year, month, date] = day.split('-').map(Number)
  if (year === undefined || month === undefined || date === undefined) return undefined

  const moment =
    edge === 'start'
      ? new Date(year, month - 1, date, 0, 0, 0)
      : new Date(year, month - 1, date, 23, 59, 59)
  if (Number.isNaN(moment.getTime())) return undefined

  const offsetMinutes = -moment.getTimezoneOffset()
  const sign = offsetMinutes < 0 ? '-' : '+'
  const offsetHours = Math.floor(Math.abs(offsetMinutes) / 60)
  const offsetRest = Math.abs(offsetMinutes) % 60

  const pad = (value: number) => String(value).padStart(2, '0')
  const time = `${pad(moment.getHours())}:${pad(moment.getMinutes())}:${pad(moment.getSeconds())}`
  const calendarDay = `${String(moment.getFullYear()).padStart(4, '0')}-${pad(moment.getMonth() + 1)}-${pad(moment.getDate())}`

  return `${calendarDay}T${time}${sign}${pad(offsetHours)}:${pad(offsetRest)}`
}

export type ListRequestInput = {
  filters: AuctionListFilters
  page: number
  perPage: number
}

export function buildListRequest({ filters, page, perPage }: ListRequestInput): AuctionListRequest {
  const request: AuctionListRequest = { page, per_page: perPage }

  if (filters.cargo_num !== undefined) request.cargo_num = filters.cargo_num
  if (filters.auc_type !== undefined) request.auc_type = filters.auc_type

  // Статус аукциона: строки в адресе → числа в запросе. Значения без кода в схеме
  // отбрасываются — отправить их нечем.
  if (filters.auction_status !== undefined) {
    const codes = filters.auction_status
      .map(auctionStatusToCode)
      .filter((code): code is number => code !== null)
    if (codes.length > 0) request.statuses = codes
  }

  // Торговый статус пользователя: строками, в поле `status`. Числовой близнец
  // `mobile_statuses` не отправляется — он покрывает не все значения enum'а,
  // и дублирование одного фильтра двумя полями контракт никак не описывает.
  if (filters.my_status !== undefined) request.status = filters.my_status

  // Название и идентификатор отправляются вместе: контракт допускает оба и не
  // описывает, как они соотносятся. Идентификатор есть только у городов справочника.
  if (filters.load_city !== undefined) {
    request.load_city = filters.load_city
    const city = findCityByName(filters.load_city)
    if (city !== undefined) request.load_gc_id = city.gcId
  }
  if (filters.unload_city !== undefined) {
    request.unload_city = filters.unload_city
    const city = findCityByName(filters.unload_city)
    if (city !== undefined) request.unload_gc_id = city.gcId
  }

  const loadFrom =
    filters.load_date_from === undefined ? undefined : toIsoMoment(filters.load_date_from, 'start')
  const loadTo =
    filters.load_date_to === undefined ? undefined : toIsoMoment(filters.load_date_to, 'end')
  if (loadFrom !== undefined) request.load_date_from = loadFrom
  if (loadTo !== undefined) request.load_date_to = loadTo

  if (filters.is_available !== undefined) request.is_available = filters.is_available
  if (filters.is_bidder !== undefined) request.is_bidder = filters.is_bidder

  // Цена в задании названа просто «ценой»; в контракте фильтруемых цен две —
  // текущая и за километр. Берётся текущая: именно она показана на карточке.
  if (filters.price_from !== undefined) request.current_price_from = filters.price_from
  if (filters.price_to !== undefined) request.current_price_to = filters.price_to

  return request
}
