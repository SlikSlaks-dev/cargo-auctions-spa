import { useQuery } from '@tanstack/react-query'
import { getRouteApi, Link, Outlet } from '@tanstack/react-router'

import { auctionDetailQuery } from '@/entities/auction/api/auction-queries'
import { ApiError } from '@/shared/api/http'
import { formatDateTime, formatMoney, formatText } from '@/shared/lib/format'
import { Button } from '@/shared/ui/button'
import { buttonClassName } from '@/shared/ui/button-class'
import { Skeleton } from '@/shared/ui/skeleton'
import { StateMessage } from '@/shared/ui/state-message'

/**
 * Детальная страница. На этом этапе показывает опорные поля и точку монтирования
 * для режима ставки: он открывается вложенным маршрутом, то есть по прямой ссылке.
 */

const route = getRouteApi('/auctions/$auctionUuid')

export function AuctionDetailPage() {
  const { auctionUuid } = route.useParams()
  const { data, isPending, isError, error, refetch } = useQuery(auctionDetailQuery(auctionUuid))

  if (isPending) {
    return (
      <div className="space-y-3">
        <Skeleton className="h-7 w-64" />
        <Skeleton className="h-32 w-full" />
      </div>
    )
  }

  if (isError) {
    const notFound = error instanceof ApiError && error.isNotFound
    return (
      <StateMessage
        tone="danger"
        title={notFound ? 'Аукцион не найден' : 'Не удалось загрузить аукцион'}
        description={error.message}
        action={
          notFound ? (
            <Link
              to="/auctions"

              className={buttonClassName({ variant: 'secondary' })}
            >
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

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-baseline justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold tracking-tight">
            Заявка {formatText(data.main.cargo_num)}
          </h1>
          <p className="text-sm text-slate-500">
            Торги до {formatDateTime(data.trading.stop_time)}
          </p>
        </div>
        <div className="text-right">
          <p className="tabular text-lg font-semibold">
            {formatMoney(data.trading.price?.current, data.payment.currency_code)}
          </p>
          <p className="text-xs text-slate-500">текущая цена</p>
        </div>
      </div>

      <div className="flex flex-wrap gap-3">
        {data.trading.can_set_bet === true ? (
          <Link
            to="/auctions/$auctionUuid/bet"
            params={{ auctionUuid }}
            className={buttonClassName()}
          >
            Сделать ставку
          </Link>
        ) : (
          <Button disabled>Ставки закрыты</Button>
        )}
        <Link
          to="/auctions"

          className={buttonClassName({ variant: 'secondary' })}
        >
          К списку
        </Link>
      </div>

      {/* Точка монтирования вложенного маршрута установки ставки. */}
      <Outlet />
    </div>
  )
}
