import { useMutation, useQueryClient } from '@tanstack/react-query'
import { z } from 'zod'

import { auctionKeys } from '@/entities/auction/api/auction-queries'
import { betKeys } from '@/entities/bet/api/bet-queries'
import { ApiError, apiFetch } from '@/shared/api/http'

/**
 * Установка ставки.
 *
 * Ответ на `POST` в контракте объявлен без `content` — «проксируется от upstream», —
 * поэтому тело принципиально не разбирается: успех определяется статусом. Схема
 * `z.unknown()` здесь означает «что бы ни пришло, это не наши данные», а не «нам лень
 * описать ответ».
 *
 * После успеха инвалидируются три ветки кеша: список (там текущая цена и торговый
 * статус), детальная (цены, `your`, время окончания после продления) и история ставок.
 * Инвалидация по префиксу — так под неё попадают все страницы списка и оба режима
 * истории (`all=true` и без него), а не только те, что открыты сейчас.
 */

const emptyResponseSchema = z.unknown()

export type PlaceBetInput = { price: number }

export function usePlaceBetMutation(auctionUuid: string) {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({ price }: PlaceBetInput) =>
      apiFetch(`/auctions/${auctionUuid}/bets`, {
        method: 'POST',
        body: { price },
        schema: emptyResponseSchema,
      }),

    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: auctionKeys.lists() }),
        queryClient.invalidateQueries({ queryKey: auctionKeys.detail(auctionUuid) }),
        queryClient.invalidateQueries({ queryKey: [...betKeys.all, auctionUuid] }),
      ])
    },

    /**
     * 422 — это сообщение о том, что сервер судил по состоянию, которого клиент
     * не видел: чаще всего цену успели перебить, пока форма была открыта.
     *
     * Детальную приходится перечитывать здесь же. Границы цены и подсказка под полем
     * берутся из её кеша, а он инвалидируется только после успеха, — без этого форма
     * продолжала советовать «ближайшую допустимую» цену, которую сервер уже отвергает,
     * и пользователь застревал: правка поля возвращала ту же устаревшую подсказку,
     * а `refetchOnWindowFocus` выключен, так что сам по себе кеш не обновился бы.
     *
     * Перезапрос намеренно не ожидается. React Query дожидается `onError` до того, как
     * переведёт мутацию в состояние ошибки, поэтому `await` держал бы кнопку в загрузке
     * весь круг до сервера, а формулировку отказа — за ним же. Пользователю сообщение
     * нужно сразу; границы цены нужны на шаг позже, когда он возьмётся править поле,
     * и к тому моменту перезапрос успевает завершиться.
     */
    onError: (error) => {
      if (error instanceof ApiError && error.isValidation) {
        void queryClient.invalidateQueries({ queryKey: auctionKeys.detail(auctionUuid) })
      }
    },
  })
}
