import { z } from 'zod'

import {
  auctionFiltersSchema,
  repairFilterRanges,
  type AuctionListFilters,
} from '@/entities/auction/model/list-filters'
import type { Assignable, Expect } from '@/shared/lib/type-assert'

/**
 * Search-параметры списка: пагинация плюс фильтры.
 *
 * Задание требует «Zod-валидация search params с безопасными fallback-значениями».
 * Реализовано так: каждое поле необязательно и не выбрасывает исключений ни на каком
 * входе — и отсутствие значения, и мусор в адресе дают одно и то же, «не задано».
 * Значения по умолчанию подставляет `resolveListSearch` в одном месте.
 *
 * Почему поля необязательны, а не заполнены по умолчанию прямо в схеме: иначе маршрут
 * объявил бы search обязательным, и любая ссылка на список из другого места — из шапки,
 * с детальной, со страницы «не найдено» — была бы обязана передавать пагинацию. Это
 * потянуло бы импорт значений по умолчанию через границы слайсов и нарушило бы FSD.
 *
 * Разбор самих фильтров живёт в слое сущности: его же читает панель фильтров, а она
 * страницу видеть не может.
 */
export const auctionListSearchSchema = auctionFiltersSchema
  .extend({
    page: z.coerce.number().int().min(1).optional().catch(undefined),
    perPage: z.coerce.number().int().min(1).max(100).optional().catch(undefined),
  })
  // Парные значения чинятся после разбора: «цена от больше цены до» — свойство пары,
  // а не отдельного поля, и проверить его схемой поля невозможно.
  .transform(repairFilterRanges)

export type AuctionListSearch = z.infer<typeof auctionListSearchSchema>

/** Search-параметры обязаны оставаться надмножеством фильтров: их читает билдер запроса. */
export type _SearchIncludesFilters = Expect<Assignable<AuctionListSearch, AuctionListFilters>>

const DEFAULTS = { page: 1, perPage: 20 } as const

/** Единственное место, где живут значения по умолчанию. */
export function resolveListSearch(search: AuctionListSearch): { page: number; perPage: number } {
  return {
    page: search.page ?? DEFAULTS.page,
    perPage: search.perPage ?? DEFAULTS.perPage,
  }
}

/**
 * Номер страницы в том виде, в каком он кладётся в адрес.
 *
 * Первая страница — значение по умолчанию, и в ссылке ему делать нечего: роутер вычищает
 * ключи, пришедшие с `undefined`. Иначе достаточно было сходить на вторую страницу
 * и вернуться, чтобы в адресе навсегда осел `?page=1`, — ссылка на список переставала
 * быть короткой, хотя показывает ровно то же, что и чистый `/auctions`.
 */
export function toPageParam(page: number): number | undefined {
  return page === DEFAULTS.page ? undefined : page
}
