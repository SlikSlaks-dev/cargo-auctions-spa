import { getRouteApi, useNavigate } from '@tanstack/react-router'

import { Button } from '@/shared/ui/button'

/**
 * Режим установки ставки.
 *
 * Открывается вложенным маршрутом `/auctions/$auctionUuid/bet`, а не состоянием
 * компонента: задание требует, чтобы режим открывался по ссылке. Побочная выгода —
 * кнопка «назад» закрывает форму, а адрес можно переслать.
 *
 * Сама форма с валидацией по правилам ставки появляется отдельным этапом.
 */

const route = getRouteApi('/auctions/$auctionUuid/bet')

export function PlaceBetPage() {
  const { auctionUuid } = route.useParams()
  const navigate = useNavigate()

  return (
    <section
      aria-label="Установка ставки"
      className="rounded-lg border border-slate-200 bg-white p-4"
    >
      <h2 className="font-medium">Ставка по аукциону</h2>
      <p className="mt-1 text-sm text-slate-600">
        Форма с валидацией подключается следующим этапом. Идентификатор: {auctionUuid}
      </p>
      <Button
        variant="secondary"
        size="sm"
        className="mt-3"
        onClick={() => {
          void navigate({ to: '/auctions/$auctionUuid', params: { auctionUuid } })
        }}
      >
        Закрыть
      </Button>
    </section>
  )
}
