import { QueryClient } from '@tanstack/react-query'

import { ApiError, ContractError } from '@/shared/api/http'

/**
 * Политики кеша и повторов.
 *
 * Повторять имеет смысл далеко не всё. 404 и 422 — окончательные ответы: повтор даст
 * тот же результат и лишь задержит показ ошибки. 503 и сетевой сбой, наоборот, обычно
 * временные. Нарушение контракта не повторяется никогда — если ответ не соответствует
 * схеме, второй такой же ответ ничего не изменит.
 *
 * `staleTime` в полминуты: цены в идущих торгах меняются, но не ежесекундно, а свежий
 * запрос при каждом возврате на список раздражал бы миганием.
 */
export function createQueryClient(): QueryClient {
  return new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 30_000,
        gcTime: 5 * 60_000,
        retry: (failureCount, error) => {
          if (error instanceof ContractError) return false
          if (error instanceof ApiError) return error.isRetryable && failureCount < 2
          return failureCount < 2
        },
        retryDelay: (attempt) => Math.min(1000 * 2 ** attempt, 5000),
        // Возврат на вкладку не должен перерисовывать список под курсором.
        refetchOnWindowFocus: false,
      },
      mutations: {
        // Ставка — не идемпотентная операция: повтор мог бы поставить её дважды.
        retry: false,
      },
    },
  })
}
