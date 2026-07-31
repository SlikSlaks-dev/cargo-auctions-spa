import type { AuctionDetailVm } from '@/entities/auction/model/auction-detail.vm'
import { currencySymbol, NBSP } from '@/shared/lib/format'
import { Card } from '@/shared/ui/card'
import { DataList, DataRow } from '@/shared/ui/data-list'

/**
 * Условия оплаты.
 *
 * `condition` и `condition_predefined` в контракте существуют одновременно и без
 * объяснения приоритета. Показываются оба: выбранное из справочника и написанное
 * руками — разные вещи, и подменять одно другим значит скрывать от перевозчика
 * часть договорённости.
 */
export function PaymentBlock({ auction }: { auction: AuctionDetailVm }) {
  const { payment } = auction

  return (
    <Card title="Оплата">
      <DataList>
        <DataRow label="Форма оплаты">{payment.form}</DataRow>
        <DataRow label="Валюта">
          {payment.currencyCode === null
            ? undefined
            : `${currencySymbol(payment.currencyCode)} (${payment.currencyCode})`}
        </DataRow>
        <DataRow label="Отсрочка">
          {payment.delay === null
            ? undefined
            : `${String(payment.delay)}${NBSP}${payment.delayUnitLabel}`}
        </DataRow>
        <DataRow label="Предоплата">{payment.prepay}</DataRow>
        <DataRow label="Условие из справочника" wide>
          {payment.conditionPredefined}
        </DataRow>
        <DataRow label="Дополнительное условие" wide>
          {payment.condition}
        </DataRow>
      </DataList>
    </Card>
  )
}
