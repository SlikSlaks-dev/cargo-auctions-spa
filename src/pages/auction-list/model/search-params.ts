import { z } from 'zod'

/**
 * Search-параметры списка.
 *
 * Задание требует «Zod-валидация search params с безопасными fallback-значениями».
 * Реализовано так: каждое поле необязательно и снабжено `.catch(undefined)`, то есть
 * и отсутствие значения, и мусор в адресе дают одно и то же — «не задано». Значения
 * по умолчанию подставляет `resolveListSearch` в одном месте.
 *
 * Почему поля необязательны, а не заполнены по умолчанию прямо в схеме: иначе маршрут
 * объявил бы search обязательным, и любая ссылка на список из другого места — из шапки,
 * с детальной, со страницы «не найдено» — была бы обязана передавать пагинацию. Это
 * потянуло бы импорт значений по умолчанию через границы слайсов и нарушило бы FSD.
 *
 * На этом этапе здесь только пагинация; фильтры добавляются вместе с панелью фильтров.
 */
export const auctionListSearchSchema = z.object({
  page: z.coerce.number().int().min(1).optional().catch(undefined),
  perPage: z.coerce.number().int().min(1).max(100).optional().catch(undefined),
})

export type AuctionListSearch = z.infer<typeof auctionListSearchSchema>

const DEFAULTS = { page: 1, perPage: 20 } as const

/** Единственное место, где живут значения по умолчанию. */
export function resolveListSearch(search: AuctionListSearch): { page: number; perPage: number } {
  return {
    page: search.page ?? DEFAULTS.page,
    perPage: search.perPage ?? DEFAULTS.perPage,
  }
}
