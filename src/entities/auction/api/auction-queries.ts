import { queryOptions } from '@tanstack/react-query'

import { apiFetch } from '@/shared/api/http'

import { auctionDetailResponseSchema } from '../model/auction-detail.dto'
import { auctionListResponseSchema } from '../model/auction-list.dto'

/**
 * Запросы аукционов.
 *
 * Ключи собираются здесь, а не по месту использования: их же инвалидирует установка
 * ставки, и если ключ разъедется хотя бы в одном символе, список после ставки останется
 * со старой ценой — без единой ошибки в консоли.
 *
 * Тело запроса списка входит в ключ целиком: смена любого фильтра — это другой запрос.
 */
export const auctionKeys = {
  all: ['auctions'] as const,
  lists: () => [...auctionKeys.all, 'list'] as const,
  list: (query: unknown) => [...auctionKeys.lists(), query] as const,
  details: () => [...auctionKeys.all, 'detail'] as const,
  detail: (auctionUuid: string) => [...auctionKeys.details(), auctionUuid] as const,
}

export function auctionListQuery(query: Record<string, unknown>) {
  return queryOptions({
    queryKey: auctionKeys.list(query),
    queryFn: ({ signal }) =>
      apiFetch('/auctions/list', {
        method: 'POST',
        body: query,
        schema: auctionListResponseSchema,
        signal,
      }),
  })
}

export function auctionDetailQuery(auctionUuid: string) {
  return queryOptions({
    queryKey: auctionKeys.detail(auctionUuid),
    queryFn: ({ signal }) =>
      apiFetch(`/auctions/${auctionUuid}`, {
        schema: auctionDetailResponseSchema,
        signal,
      }),
  })
}
