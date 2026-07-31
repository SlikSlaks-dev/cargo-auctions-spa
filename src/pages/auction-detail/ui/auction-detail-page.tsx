import { useQuery } from '@tanstack/react-query'
import { getRouteApi, Link, Outlet, useRouter } from '@tanstack/react-router'
import { useMemo } from 'react'

import { auctionDetailQuery } from '@/entities/auction/api/auction-queries'
import { toAuctionDetailVm } from '@/entities/auction/model/auction-detail.vm'
import { ApiError, ContractError } from '@/shared/api/http'
import { formatDateTime, formatText, formatTimeLeft } from '@/shared/lib/format'
import { Badge } from '@/shared/ui/badge'
import { Button } from '@/shared/ui/button'
import { buttonClassName } from '@/shared/ui/button-class'
import { Card } from '@/shared/ui/card'
import { Skeleton } from '@/shared/ui/skeleton'
import { StateMessage } from '@/shared/ui/state-message'
import { AuctionSummary } from '@/widgets/auction-summary/ui/auction-summary'
import { BetsTable } from '@/widgets/bets-table/ui/bets-table'

/**
 * Детальная страница аукциона.
 *
 * Данные проходят через маппер: в ответе тринадцать ценовых полей, дублирующийся флаг
 * скрытия истории и груз, которого в блоке `cargo` нет. Держать эту сборку в компоненте
 * значило бы тестировать её только через отрисовку.
 */

const route = getRouteApi('/auctions/$auctionUuid')

function DetailSkeleton() {
  return (
    <div className="space-y-4" aria-busy="true" aria-label="Загрузка аукциона">
      <Skeleton className="h-7 w-64" />
      <div className="grid gap-4 xl:grid-cols-2">
        <Skeleton className="h-64 w-full" />
        <Skeleton className="h-64 w-full" />
      </div>
    </div>
  )
}

export function AuctionDetailPage() {
  const { auctionUuid } = route.useParams()
  const router = useRouter()
  const { data, isPending, isError, error, refetch } = useQuery(auctionDetailQuery(auctionUuid))

  const auction = useMemo(() => (data === undefined ? null : toAuctionDetailVm(data)), [data])

  /**
   * Возврат к списку — шаг назад по истории, а не переход по адресу `/auctions`.
   * Прямой переход потерял бы фильтры и страницу: они живут в search-параметрах,
   * а детальная о них ничего не знает. Если истории нет — страницу открыли по прямой
   * ссылке, — остаётся обычный переход.
   */
  const backToList = () => {
    if (router.history.canGoBack()) {
      router.history.back()
      return
    }
    void router.navigate({ to: '/auctions' })
  }

  if (isPending) return <DetailSkeleton />

  if (isError) {
    const notFound = error instanceof ApiError && error.isNotFound
    const unavailable = error instanceof ApiError && error.status === 503
    const brokenContract = error instanceof ContractError

    return (
      <StateMessage
        tone="danger"
        title={
          notFound
            ? 'Аукцион не найден'
            : unavailable
              ? 'Сервис временно недоступен'
              : brokenContract
                ? 'Ответ сервиса не соответствует контракту'
                : 'Не удалось загрузить аукцион'
        }
        description={
          brokenContract
            ? 'Данные пришли в неожиданном формате. Повтор запроса не поможет — нужна проверка на стороне сервиса.'
            : error.message
        }
        action={
          notFound || brokenContract ? (
            <Link to="/auctions" className={buttonClassName({ variant: 'secondary' })}>
              К списку
            </Link>
          ) : (
            <Button
              variant="secondary"
              onClick={() => {
                void refetch()
              }}
            >
              Повторить
            </Button>
          )
        }
      />
    )
  }

  if (auction === null) return <DetailSkeleton />

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 space-y-2">
          <Button variant="ghost" size="sm" className="-ml-3" onClick={backToList}>
            ← К списку
          </Button>
          <h1 className="text-xl font-semibold tracking-tight">
            Заявка {formatText(auction.cargoNum)}
          </h1>
          <div className="flex flex-wrap items-center gap-2">
            <Badge tone="neutral">{auction.aucTypeLabel}</Badge>
            <Badge tone={auction.statusTone}>{auction.statusLabel}</Badge>
            {auction.tradingStatus !== 'NotParticipating' && (
              <Badge tone={auction.tradingStatusTone}>{auction.tradingStatusLabel}</Badge>
            )}
            {auction.isFavorite && <Badge tone="info">В избранном</Badge>}
          </div>
        </div>

        <Card className="w-full sm:w-auto" bodyClassName="p-4 sm:text-right">
          <p className="text-xs text-slate-500">До окончания торгов</p>
          <p className="tabular text-lg font-semibold">{formatTimeLeft(auction.stopTime)}</p>
          <p className="tabular text-xs text-slate-500">{formatDateTime(auction.stopTime)}</p>

          <div className="mt-3">
            {auction.restrictions.canSetBet ? (
              <Link
                to="/auctions/$auctionUuid/bet"
                params={{ auctionUuid }}
                className={buttonClassName()}
              >
                {auction.ownBet?.hasBet === true ? 'Изменить ставку' : 'Сделать ставку'}
              </Link>
            ) : (
              // Причину недоступности контракт не сообщает — только сам факт,
              // поэтому подпись описывает состояние, а не выдумывает объяснение.
              <Button disabled>Ставки закрыты</Button>
            )}
          </div>
        </Card>
      </div>

      <AuctionSummary auction={auction} />

      {/*
        Ставки — отдельный запрос и отдельное состояние загрузки, поэтому блок стоит
        рядом со сводкой, а не внутри неё: сводка уже отрисована, пока история грузится.
      */}
      <BetsTable
        auctionUuid={auctionUuid}
        hideBetsHistory={auction.restrictions.hideBetsHistory}
        hidePlaces={auction.restrictions.hidePlaces}
        currencyCode={auction.payment.currencyCode}
      />

      {/* Точка монтирования вложенного маршрута установки ставки. */}
      <Outlet />
    </div>
  )
}
