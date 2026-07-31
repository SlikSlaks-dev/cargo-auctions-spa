import type { AuctionDetailVm } from '@/entities/auction/model/auction-detail.vm'
import { formatDate, formatText } from '@/shared/lib/format'
import { Card } from '@/shared/ui/card'
import { DataList, DataRow } from '@/shared/ui/data-list'

import { CargoBlock } from './cargo-block'
import { OrganizerBlock } from './organizer-block'
import { PaymentBlock } from './payment-block'
import { RouteBlock } from './route-block'
import { TradingBlock } from './trading-block'

/**
 * Содержимое детальной страницы, собранное из блоков.
 *
 * Порядок продиктован тем, зачем сюда приходят: сначала торги — цена, шаг, своя
 * ставка, — потом маршрут и груз, и только затем справочные блоки. Разбивка на
 * колонки начинается с `xl`: на планшете два столбца дают колонку в 350 px, где
 * пары «подпись — значение» переносятся по слогам.
 */
export function AuctionSummary({ auction }: { auction: AuctionDetailVm }) {
  return (
    <div className="grid gap-4 xl:grid-cols-2">
      <TradingBlock auction={auction} />
      <RouteBlock auction={auction} />
      <CargoBlock auction={auction} />
      <PaymentBlock auction={auction} />
      <OrganizerBlock auction={auction} />

      <Card title="Реквизиты заявки">
        <DataList>
          <DataRow label="Номер заявки">{auction.cargoNum}</DataRow>
          <DataRow label="Дата груза">
            {auction.cargoDate === null ? undefined : formatDate(auction.cargoDate)}
          </DataRow>
          <DataRow label="Создана">
            {auction.createdAt === null ? undefined : formatDate(auction.createdAt)}
          </DataRow>
          <DataRow label="Сборка">
            {auction.assemblyNum === null
              ? undefined
              : `${formatText(auction.assemblyNum)} от ${formatDate(auction.assemblyDate)}`}
          </DataRow>
          <DataRow label="Идентификатор аукциона" wide>
            <span className="tabular text-xs break-all">{auction.auctionUuid}</span>
          </DataRow>
        </DataList>
      </Card>
    </div>
  )
}
