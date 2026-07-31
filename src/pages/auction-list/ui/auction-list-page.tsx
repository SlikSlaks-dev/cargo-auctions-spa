import { useQueries, useQuery } from '@tanstack/react-query'
import { getRouteApi } from '@tanstack/react-router'
import { useMemo } from 'react'

import { auctionDetailQuery, auctionListQuery } from '@/entities/auction/api/auction-queries'
import { toAuctionListItemVm } from '@/entities/auction/model/auction-list.vm'
import { AuctionCard } from '@/entities/auction/ui/auction-card'
import { AuctionCardSkeleton } from '@/entities/auction/ui/auction-card-skeleton'
import { ApiError, ContractError } from '@/shared/api/http'
import { Button } from '@/shared/ui/button'
import { StateMessage } from '@/shared/ui/state-message'

import { resolveListSearch } from '../model/search-params'

const route = getRouteApi('/auctions')

/** Сколько скелетов показывать: примерно экран на типичной высоте. */
const SKELETON_COUNT = 6

export function AuctionListPage() {
  const search = route.useSearch()
  const { page, perPage } = resolveListSearch(search)
  const navigate = route.useNavigate()

  const listQuery = useQuery(auctionListQuery({ page, per_page: perPage }))

  const items = useMemo(
    () => (listQuery.data?.data ?? []).map(toAuctionListItemVm),
    [listQuery.data],
  )

  /**
   * Шаг ставки в `AuctionListItem` отсутствует — он есть только в детальной. Здесь
   * читается кеш, прогретый префетчем при наведении: `enabled: false` означает
   * «ничего не запрашивать, только подписаться на кеш». Подписка нужна ради
   * реактивности — иначе шаг появлялся бы лишь при следующей случайной перерисовке.
   *
   * Дёргать детальную для каждой карточки специально было бы двадцатью лишними
   * запросами ради одного числа, поэтому шаг показывается только там, где данные
   * уже есть. На мобильном наведения не существует, значит шага там не будет никогда,
   * и это честнее мигающего поля.
   */
  const stepByUuid = useQueries({
    queries: items.map((item) => ({ ...auctionDetailQuery(item.auctionUuid), enabled: false })),
    combine: (results) => {
      const steps = new Map<string, number | null>()
      results.forEach((result, index) => {
        const uuid = items[index]?.auctionUuid
        if (uuid !== undefined) steps.set(uuid, result.data?.trading.price?.step ?? null)
      })
      return steps
    },
  })

  if (listQuery.isPending) {
    return (
      <div className="space-y-4" aria-busy="true" aria-label="Загрузка списка аукционов">
        <div className="h-7 w-40 animate-pulse rounded bg-slate-200" />
        <div className="space-y-3">
          {Array.from({ length: SKELETON_COUNT }, (_, index) => (
            <AuctionCardSkeleton key={index} />
          ))}
        </div>
      </div>
    )
  }

  if (listQuery.isError) {
    const { error } = listQuery
    const unavailable = error instanceof ApiError && error.status === 503
    const brokenContract = error instanceof ContractError

    return (
      <StateMessage
        tone="danger"
        title={
          unavailable
            ? 'Сервис временно недоступен'
            : brokenContract
              ? 'Ответ сервиса не соответствует контракту'
              : 'Не удалось загрузить список'
        }
        description={
          brokenContract
            ? 'Данные пришли в неожиданном формате. Повтор запроса не поможет — нужна проверка на стороне сервиса.'
            : error.message
        }
        action={
          brokenContract ? undefined : (
            <Button
              variant="secondary"
              onClick={() => {
                void listQuery.refetch()
              }}
            >
              Повторить
            </Button>
          )
        }
      />
    )
  }

  const meta = listQuery.data.meta
  const lastPage = meta?.last_page ?? 1

  if (items.length === 0) {
    return (
      <StateMessage
        title="Аукционы не найдены"
        description={
          page > 1
            ? 'На этой странице ничего нет — возможно, список стал короче.'
            : 'По заданным условиям ничего не нашлось.'
        }
        action={
          page > 1 ? (
            <Button
              variant="secondary"
              onClick={() => {
                void navigate({ search: (prev) => ({ ...prev, page: 1 }) })
              }}
            >
              На первую страницу
            </Button>
          ) : undefined
        }
      />
    )
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h1 className="text-xl font-semibold tracking-tight">Аукционы</h1>
        <p className="tabular text-sm text-slate-500" aria-live="polite">
          {meta?.from}–{meta?.to} из {meta?.total}
          {listQuery.isFetching && ' · обновление…'}
        </p>
      </div>

      <ul className="space-y-3">
        {items.map((item) => (
          <li key={item.auctionUuid}>
            <AuctionCard item={item} step={stepByUuid.get(item.auctionUuid) ?? null} />
          </li>
        ))}
      </ul>

      {lastPage > 1 && (
        <nav className="flex items-center justify-center gap-3" aria-label="Страницы списка">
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
        </nav>
      )}
    </div>
  )
}
