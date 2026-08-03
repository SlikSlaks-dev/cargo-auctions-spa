import { useQuery } from '@tanstack/react-query'
import { getRouteApi, useNavigate, useRouter } from '@tanstack/react-router'
import { useMemo } from 'react'

import { auctionDetailQuery } from '@/entities/auction/api/auction-queries'
import { toAuctionDetailVm } from '@/entities/auction/model/auction-detail.vm'
import { PlaceBetForm } from '@/features/place-bet/ui/place-bet-form'
import type { BetBounds } from '@/shared/contract/bet-rules'
import { formatMoney } from '@/shared/lib/format'
import { Modal } from '@/shared/ui/modal'
import { QueryError } from '@/shared/ui/query-error'
import { Skeleton } from '@/shared/ui/skeleton'
import { StateMessage } from '@/shared/ui/state-message'

/**
 * Режим установки ставки.
 *
 * Открывается вложенным маршрутом `/auctions/$auctionUuid/bet`, а не состоянием
 * компонента: задание требует, чтобы режим открывался по ссылке. Побочная выгода —
 * кнопка «назад» закрывает окно, а адрес можно переслать.
 *
 * Границы цены берутся из той же детальной, что уже открыта под окном: отдельного
 * эндпоинта «правила ставки» контракт не даёт, а запрос из кеша здесь мгновенный.
 * Прямой заход по ссылке загрузит детальную сам — окно тогда покажет skeleton.
 */

const route = getRouteApi('/auctions/$auctionUuid/bet')

export function PlaceBetPage() {
  const { auctionUuid } = route.useParams()
  const navigate = useNavigate()
  const router = useRouter()

  const { data, isPending, isError, error, refetch } = useQuery(auctionDetailQuery(auctionUuid))
  const auction = useMemo(() => (data === undefined ? null : toAuctionDetailVm(data)), [data])

  /**
   * Закрытие — шаг назад по истории, а не переход по адресу.
   *
   * Переход добавлял бы в историю ещё одну запись, и цепочка становилась
   * «список → детальная → ставка → детальная». Кнопка «назад» после успешной
   * ставки открывала форму заново, и «← К списку» на детальной — она тоже ходит
   * через историю — приводила туда же вместо списка.
   *
   * Если истории нет, окно открыли по прямой ссылке: тогда переход с заменой
   * записи, чтобы «назад» не возвращал в только что закрытую форму.
   */
  const close = () => {
    if (router.history.canGoBack()) {
      router.history.back()
      return
    }
    void navigate({ to: '/auctions/$auctionUuid', params: { auctionUuid }, replace: true })
  }

  const bounds: BetBounds | null = useMemo(
    () =>
      auction === null
        ? null
        : {
            aucType: auction.aucType,
            current: auction.price.current,
            available: auction.price.available,
            min: auction.price.min,
            max: auction.price.max,
            step: auction.price.step,
          },
    [auction],
  )

  return (
    <Modal title="Ставка по аукциону" onClose={close}>
      {isPending ? (
        <div className="space-y-3" aria-busy="true" aria-label="Загрузка условий ставки">
          <Skeleton className="h-10 w-full" />
          <Skeleton className="h-10 w-40" />
        </div>
      ) : isError ? (
        // Тот же разбор ошибки, что и на остальных экранах: окно открывается по прямой
        // ссылке, значит все состояния детальной доходят и сюда. Своя формулировка
        // означала бы, что 401 внутри окна выглядит сетевым сбоем, хотя страница
        // под ним честно пишет «Требуется вход».
        <QueryError
          error={error}
          subject="условия ставки"
          notFoundTitle="Аукцион не найден"
          className="border-0 py-6"
          onRetry={() => {
            void refetch()
          }}
        />
      ) : auction === null || bounds === null ? null : !auction.restrictions.canSetBet ? (
        // Объясняющий текст, а не пустая форма: причину сервер не сообщает,
        // но показывать поле, которое всё равно не примет ставку, нечестно.
        <StateMessage
          title="Ставки по этому аукциону закрыты"
          description="Организатор не принимает ставки: торги завершены или доступ к ним ограничен."
          className="border-0 py-6"
        />
      ) : (
        <div className="space-y-4">
          <dl className="grid grid-cols-2 gap-3 text-sm">
            <div>
              <dt className="text-xs text-slate-500">Текущая цена</dt>
              <dd className="tabular font-medium">
                {formatMoney(auction.price.current, auction.payment.currencyCode)}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500">Тип аукциона</dt>
              <dd>{auction.aucTypeLabel}</dd>
            </div>
          </dl>

          <PlaceBetForm
            auctionUuid={auctionUuid}
            bounds={bounds}
            currencyCode={auction.payment.currencyCode}
            onSuccess={close}
          />
        </div>
      )}
    </Modal>
  )
}
