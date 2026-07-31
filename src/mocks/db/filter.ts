import { codeToAuctionStatus, codeToTradingStatus } from '@/shared/contract/enums'

import { PAGINATION } from '../config'
import type { ApiListMeta, AuctionRecord } from './model'
import type { ListQuery } from './request'
import { isBidderOf, pricePerKmOf, tradingStatusOf } from './project'

/**
 * Отбор, сортировка и пагинация списка — то, что в настоящем API делает база.
 *
 * Вынесено из хендлера отдельным модулем, потому что это чистая функция от запроса
 * и набора записей: её можно проверить тестами, не поднимая сеть.
 *
 * Фильтры применяются к внутренней записи, а не к спроецированному ответу, кроме
 * торгового статуса и цены за км — они производные и берутся у проекции, чтобы отбор
 * и выдача не разошлись.
 */

/** Точки маршрута: первая погрузка и последняя выгрузка. */
function loadPoint(record: AuctionRecord) {
  return record.routes.find((point) => point.op_type === 'Loading')
}

function unloadPoint(record: AuctionRecord) {
  return [...record.routes].reverse().find((point) => point.op_type === 'Unloading')
}

function includesText(haystack: string | undefined, needle: string): boolean {
  return (haystack ?? '').toLowerCase().includes(needle.trim().toLowerCase())
}

function withinDates(value: string | undefined, from?: string, to?: string): boolean {
  if (value === undefined) return from === undefined && to === undefined
  const stamp = Date.parse(value)
  if (Number.isNaN(stamp)) return false
  if (from !== undefined && stamp < Date.parse(from)) return false
  if (to !== undefined && stamp > Date.parse(to)) return false
  return true
}

function withinRange(value: number | null, from?: number | null, to?: number | null): boolean {
  if (from == null && to == null) return true
  if (value === null) return false
  if (from != null && value < from) return false
  if (to != null && value > to) return false
  return true
}

/**
 * Соответствие записи фильтрам.
 *
 * Здесь же видно, почему таблицы кодов из `shared/contract/enums` нужны именно такими:
 * `statuses` приходит числами и означает статус аукциона, `status` — строками и означает
 * торговый статус пользователя. Перепутать их — вернуть не тот список.
 */
function matches(record: AuctionRecord, query: ListQuery): boolean {
  if (query.cargo_num !== undefined && !includesText(record.cargoNum, query.cargo_num)) {
    return false
  }

  if (query.auc_type !== undefined && query.auc_type.length > 0) {
    // Сравнение через `some`, а не `includes`: набор фильтра уже набора ответа
    // (в нём нет `Unknown`), и `includes` потребовал бы приведения типа.
    if (!query.auc_type.some((value) => value === record.aucType)) return false
  }

  // Статус аукциона числами.
  if (query.statuses !== undefined && query.statuses.length > 0) {
    const wanted = query.statuses.map(codeToAuctionStatus)
    if (!wanted.includes(record.status)) return false
  }

  // Торговый статус пользователя строками.
  if (query.status !== undefined && query.status.length > 0) {
    const status = tradingStatusOf(record)
    if (!query.status.some((value) => value === status)) return false
  }

  // Тот же торговый статус, но числами — легаси-фильтр мобильного клиента.
  if (query.mobile_statuses !== undefined && query.mobile_statuses.length > 0) {
    const wanted = query.mobile_statuses.map(codeToTradingStatus)
    if (!wanted.includes(tradingStatusOf(record))) return false
  }

  const load = loadPoint(record)
  const unload = unloadPoint(record)

  if (query.load_city !== undefined && !includesText(load?.location?.city_name, query.load_city)) {
    return false
  }
  if (query.load_gc_id !== undefined && load?.location?.city_gc_id !== query.load_gc_id) {
    return false
  }
  if (
    query.unload_city !== undefined &&
    !includesText(unload?.location?.city_name, query.unload_city)
  ) {
    return false
  }
  if (query.unload_gc_id !== undefined && unload?.location?.city_gc_id !== query.unload_gc_id) {
    return false
  }

  if (
    (query.load_date_from !== undefined || query.load_date_to !== undefined) &&
    !withinDates(load?.start_date, query.load_date_from, query.load_date_to)
  ) {
    return false
  }
  if (
    (query.unload_date_from !== undefined || query.unload_date_to !== undefined) &&
    !withinDates(unload?.start_date, query.unload_date_from, query.unload_date_to)
  ) {
    return false
  }
  if (
    (query.create_date_from !== undefined || query.create_date_to !== undefined) &&
    !withinDates(record.createdAt, query.create_date_from, query.create_date_to)
  ) {
    return false
  }
  if (
    (query.start_time_from !== undefined || query.start_time_to !== undefined) &&
    !withinDates(record.startTime, query.start_time_from, query.start_time_to)
  ) {
    return false
  }
  if (
    (query.stop_time_from !== undefined || query.stop_time_to !== undefined) &&
    !withinDates(record.stopTime, query.stop_time_from, query.stop_time_to)
  ) {
    return false
  }

  if (query.is_available !== undefined && record.flags.isAvailable !== query.is_available) {
    return false
  }
  if (query.is_favorite !== undefined && record.flags.isFavorite !== query.is_favorite) {
    return false
  }
  // Тот же признак, что уходит в ответ: считается одной функцией, иначе отбор
  // и выдача разъезжаются на аукционах, где своя ставка отменена.
  if (query.is_bidder !== undefined && isBidderOf(record) !== query.is_bidder) {
    return false
  }
  if (
    query.is_international_shipment !== undefined &&
    record.cargo.isInternational !== query.is_international_shipment
  ) {
    return false
  }

  if (!withinRange(record.price.current, query.current_price_from, query.current_price_to)) {
    return false
  }
  if (!withinRange(pricePerKmOf(record), query.price_per_km_from, query.price_per_km_to)) {
    return false
  }
  if (!withinRange(record.cargo.weightTons, query.weight_from, query.weight_to)) return false
  if (!withinRange(record.cargo.volumeM3, query.volume_from, query.volume_to)) return false

  if (query.body_types !== undefined && query.body_types.length > 0) {
    if (!query.body_types.includes(record.cargo.bodyType)) return false
  }

  if (query.customer !== undefined && query.customer.length > 0) {
    const byName = includesText(record.organizer.organizationName, query.customer)
    const byInn = includesText(record.organizer.organizationInn, query.customer)
    if (!byName && !byInn) return false
  }

  return true
}

/** Поля, по которым мок умеет сортировать. Контракт допустимые ключи не перечисляет. */
const SORT_VALUE: Record<string, (record: AuctionRecord) => number> = {
  start_time: (record) => Date.parse(record.startTime),
  stop_time: (record) => Date.parse(record.stopTime),
  created_at: (record) => Date.parse(record.createdAt),
  cargo_date: (record) => Date.parse(record.cargoDate),
  current_price: (record) => record.price.current ?? Number.NEGATIVE_INFINITY,
  price_per_km: (record) => pricePerKmOf(record) ?? Number.NEGATIVE_INFINITY,
}

/**
 * Сортировка. Контракт даёт два пересекающихся механизма — объект `sort` и булев
 * `is_oldest` — и не задаёт приоритет. Принято: `sort` сильнее, `is_oldest` работает
 * только когда `sort` не передан. Неизвестные ключи сортировки игнорируются.
 */
function sortRecords(records: AuctionRecord[], query: ListQuery): AuctionRecord[] {
  const sorted = [...records]
  const sortEntries = Object.entries(query.sort ?? {}).filter(([field]) => field in SORT_VALUE)

  if (sortEntries.length > 0) {
    return sorted.sort((left, right) => {
      for (const [field, direction] of sortEntries) {
        const read = SORT_VALUE[field]
        if (read === undefined) continue
        const diff = read(left) - read(right)
        if (diff !== 0) return direction === 'asc' ? diff : -diff
      }
      return 0
    })
  }

  const byCreated = (left: AuctionRecord, right: AuctionRecord) =>
    Date.parse(left.createdAt) - Date.parse(right.createdAt)

  if (query.is_oldest === true) return sorted.sort(byCreated)

  // По умолчанию — приоритетные выше, дальше новые раньше старых.
  return sorted.sort(
    (left, right) => right.prioritySort - left.prioritySort || byCreated(right, left),
  )
}

export type Selection = {
  items: AuctionRecord[]
  meta: ApiListMeta
}

export function selectAuctions(records: readonly AuctionRecord[], query: ListQuery): Selection {
  const filtered = records.filter((record) => matches(record, query))
  const sorted = sortRecords(filtered, query)

  const perPage = Math.min(Math.max(query.per_page ?? PAGINATION.perPage, 1), PAGINATION.maxPerPage)
  const lastPage = Math.max(Math.ceil(sorted.length / perPage), 1)
  const page = Math.min(Math.max(query.page ?? PAGINATION.page, 1), lastPage)

  const offset = (page - 1) * perPage
  const items = sorted.slice(offset, offset + perPage)

  return {
    items,
    meta: {
      current_page: page,
      per_page: perPage,
      last_page: lastPage,
      total: sorted.length,
      // Контракт объявляет `from` и `to` не-nullable, хотя при пустой выборке
      // Laravel-подобные API отдают null. Мок отдаёт нули — иначе пришлось бы
      // нарушать собственную типизацию ответа.
      from: items.length > 0 ? offset + 1 : 0,
      to: items.length > 0 ? offset + items.length : 0,
    },
  }
}
