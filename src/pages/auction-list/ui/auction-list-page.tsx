import { useQuery } from '@tanstack/react-query'
import { getRouteApi, Link } from '@tanstack/react-router'

import { auctionListQuery } from '@/entities/auction/api/auction-queries'
import { ApiError } from '@/shared/api/http'
import { formatMoney, formatText } from '@/shared/lib/format'
import { Button } from '@/shared/ui/button'
import { Skeleton } from '@/shared/ui/skeleton'
import { StateMessage } from '@/shared/ui/state-message'

import { resolveListSearch } from '../model/search-params'

/**
 * Список аукционов.
 *
 * На этом этапе страница подтверждает, что цепочка собрана целиком: адрес → разбор
 * search-параметров → запрос → HTTP-клиент → перехват MSW → стор → проекция → разбор
 * ответа схемой → отрисовка. Карточка со всеми полями и панель фильтров появляются
 * следующими этапами.
 */

const route = getRouteApi('/auctions')

export function AuctionListPage() {
  const { page, perPage } = resolveListSearch(route.useSearch())
  const navigate = route.useNavigate()

  const { data, isPending, isError, error, refetch, isFetching } = useQuery(
    auctionListQuery({ page, per_page: perPage }),
  )

  if (isPending) {
    return (
      <div className="space-y-3">
        <Skeleton className="h-7 w-56" />
        {Array.from({ length: 6 }, (_, index) => (
          <Skeleton key={index} className="h-20 w-full" />
        ))}
      </div>
    )
  }

  if (isError) {
    const isUnavailable = error instanceof ApiError && error.status === 503
    return (
      <StateMessage
        tone="danger"
        title={isUnavailable ? 'Сервис временно недоступен' : 'Не удалось загрузить список'}
        description={error.message}
        action={
          <Button
            variant="secondary"
            onClick={() => {
              void refetch()
            }}
          >
            Повторить
          </Button>
        }
      />
    )
  }

  const items = data.data ?? []
  const meta = data.meta

  if (items.length === 0) {
    return (
      <StateMessage
        title="Аукционы не найдены"
        description="По заданным условиям ничего нет. Попробуйте изменить параметры поиска."
      />
    )
  }

  const lastPage = meta?.last_page ?? 1

  return (
    <div className="space-y-4">
      <div className="flex items-baseline justify-between gap-4">
        <h1 className="text-xl font-semibold tracking-tight">Аукционы</h1>
        <p className="tabular text-sm text-slate-500">
          {meta?.from}–{meta?.to} из {meta?.total}
          {isFetching ? ' · обновление…' : ''}
        </p>
      </div>

      <ul className="space-y-2">
        {items.map((item) => (
          <li
            key={item.main?.order_uid}
            className="rounded-lg border border-slate-200 bg-white p-4 transition-shadow hover:shadow-sm"
          >
            <Link
              to="/auctions/$auctionUuid"
              params={{ auctionUuid: item.main?.order_uid ?? '' }}
              className="flex flex-wrap items-baseline justify-between gap-2"
            >
              <span className="font-medium">{formatText(item.main?.cargo_num)}</span>
              <span className="text-sm text-slate-600">
                {formatText(item.route?.load?.city)} → {formatText(item.route?.unload?.city)}
              </span>
              <span className="tabular font-semibold">
                {formatMoney(item.trading?.price?.current)}
              </span>
            </Link>
          </li>
        ))}
      </ul>

      <div className="flex items-center justify-center gap-3">
        <Button
          variant="secondary"
          size="sm"
          disabled={page <= 1}
          onClick={() => {
            void navigate({ search: (prev) => ({ ...prev, page: page - 1 }) })
          }}
        >
          Назад
        </Button>
        <span className="tabular text-sm text-slate-600">
          {page} / {lastPage}
        </span>
        <Button
          variant="secondary"
          size="sm"
          disabled={page >= lastPage}
          onClick={() => {
            void navigate({ search: (prev) => ({ ...prev, page: page + 1 }) })
          }}
        >
          Вперёд
        </Button>
      </div>
    </div>
  )
}
