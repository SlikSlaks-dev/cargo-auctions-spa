import { queryOptions } from '@tanstack/react-query'

import { apiFetch } from '@/shared/api/http'

import { betListResponseSchema } from '../model/bet.dto'

/**
 * История ставок аукциона.
 *
 * Ключ содержит `all`: «только активные» и «включая отменённые» — два разных ответа
 * сервера, и складывать их в один ключ значило бы показывать пользователю содержимое
 * предыдущего переключения. После установки ставки инвалидируются обе ветки — префикс
 * ключа общий.
 */
export const betKeys = {
  all: ['auctions', 'bets'] as const,
  list: (auctionUuid: string, options: { all: boolean }) =>
    [...betKeys.all, auctionUuid, options] as const,
}

export function auctionBetsQuery(auctionUuid: string, options: { all: boolean }) {
  return queryOptions({
    queryKey: betKeys.list(auctionUuid, options),
    queryFn: ({ signal }) =>
      apiFetch(`/auctions/${auctionUuid}/bets`, {
        // Параметр отправляется только когда он что-то меняет: `all=false` контракт
        // трактует так же, как его отсутствие, а лишний параметр в адресе запроса —
        // лишний повод для расхождения ключа кеша и запроса.
        query: options.all ? { all: 'true' } : {},
        schema: betListResponseSchema,
        signal,
      }),
  })
}
