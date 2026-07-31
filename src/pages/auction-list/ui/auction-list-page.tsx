import { useQueries, useQuery } from '@tanstack/react-query'
import { getRouteApi } from '@tanstack/react-router'
import { useMemo, type ReactNode } from 'react'

import { buildListRequest } from '@/entities/auction/api/build-list-request'
import { auctionDetailQuery, auctionListQuery } from '@/entities/auction/api/auction-queries'
import {
  countActiveFilters,
  EMPTY_FILTERS,
  pickFilters,
  type AuctionListFilters,
} from '@/entities/auction/model/list-filters'
import { toAuctionListItemVm } from '@/entities/auction/model/auction-list.vm'
import { AuctionCard } from '@/entities/auction/ui/auction-card'
import { AuctionCardSkeleton } from '@/entities/auction/ui/auction-card-skeleton'
import { ApiError, ContractError } from '@/shared/api/http'
import { Button } from '@/shared/ui/button'
import { StateMessage } from '@/shared/ui/state-message'
import { AuctionFilters, FiltersTrigger } from '@/widgets/auction-filters/ui/auction-filters'

import { resolveListSearch } from '../model/search-params'

const route = getRouteApi('/auctions')

/** Сколько скелетов показывать: примерно экран на типичной высоте. */
const SKELETON_COUNT = 6

export function AuctionListPage() {
  const search = route.useSearch()
  const { page, perPage } = resolveListSearch(search)
  const navigate = route.useNavigate()

  /**
   * `useSearch` возвращает стабильную ссылку, пока адрес не изменился, поэтому
   * от неё можно считать: пересборка фильтров и тела запроса на каждую перерисовку
   * означала бы новый ключ кеша и повторный запрос при любом обновлении экрана.
   */
  const filters = useMemo(() => pickFilters(search), [search])
  const request = useMemo(
    () => buildListRequest({ filters, page, perPage }),
    [filters, page, perPage],
  )

  const listQuery = useQuery(auctionListQuery(request))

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

  /**
   * Применение фильтров всегда возвращает на первую страницу: новый набор короче
   * старого чаще, чем длиннее, и остаться на седьмой странице отфильтрованного
   * списка означает увидеть пустой экран вместо результата.
   *
   * `page: undefined` вместо `page: 1` — чтобы значение по умолчанию не оседало
   * в адресе: ссылка на список остаётся короткой.
   */
  const applyFilters = (next: AuctionListFilters) => {
    void navigate({ search: (prev) => ({ ...prev, ...next, page: undefined }) })
  }

  const goToPage = (next: number) => {
    void navigate({ search: (prev) => ({ ...prev, page: next }) })
  }

  const activeCount = countActiveFilters(filters)
  const meta = listQuery.data?.meta

  let content: ReactNode

  if (listQuery.isPending) {
    content = (
      <div className="space-y-3" aria-busy="true" aria-label="Загрузка списка аукционов">
        {Array.from({ length: SKELETON_COUNT }, (_, index) => (
          <AuctionCardSkeleton key={index} />
        ))}
      </div>
    )
  } else if (listQuery.isError) {
    const { error } = listQuery
    const unavailable = error instanceof ApiError && error.status === 503
    const brokenContract = error instanceof ContractError

    content = (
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
  } else if (items.length === 0) {
    content = (
      <StateMessage
        title="Аукционы не найдены"
        description={
          page > 1
            ? 'На этой странице ничего нет — возможно, список стал короче.'
            : activeCount > 0
              ? 'По заданным фильтрам ничего не нашлось. Попробуйте снять часть условий.'
              : 'Сейчас нет ни одного аукциона.'
        }
        action={
          page > 1 ? (
            <Button
              variant="secondary"
              onClick={() => {
                goToPage(1)
              }}
            >
              На первую страницу
            </Button>
          ) : activeCount > 0 ? (
            <Button
              variant="secondary"
              onClick={() => {
                applyFilters(EMPTY_FILTERS)
              }}
            >
              Сбросить фильтры
            </Button>
          ) : undefined
        }
      />
    )
  } else {
    const lastPage = meta?.last_page ?? 1

    content = (
      <div className="space-y-4">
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
                goToPage(page - 1)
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
                goToPage(page + 1)
              }}
            >
              Вперёд
            </Button>
          </nav>
        )}
      </div>
    )
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[280px_minmax(0,1fr)]">
      <AuctionFilters value={filters} onApply={applyFilters} />

      <div className="min-w-0 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h1 className="text-xl font-semibold tracking-tight">Аукционы</h1>
          <div className="flex items-center gap-3">
            <p className="tabular text-sm text-slate-500" aria-live="polite">
              {meta === undefined
                ? 'Загрузка…'
                : meta.total === 0
                  ? 'Ничего не найдено'
                  : `${meta.from}–${meta.to} из ${meta.total}`}
              {listQuery.isFetching && ' · обновление…'}
            </p>
            <FiltersTrigger value={filters} />
          </div>
        </div>

        {content}
      </div>
    </div>
  )
}
