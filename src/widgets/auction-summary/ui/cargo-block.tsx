import type { AuctionDetailVm } from '@/entities/auction/model/auction-detail.vm'
import {
  formatDimensions,
  formatDistance,
  formatMoney,
  formatVolume,
  formatWeight,
} from '@/shared/lib/format'
import { Badge } from '@/shared/ui/badge'
import { Card } from '@/shared/ui/card'
import { DataList, DataRow } from '@/shared/ui/data-list'

/**
 * Груз и требования к транспорту.
 *
 * Название, вес и объём собраны маппером из точек маршрута — в `cargo` их нет. Цена
 * груза закрывается флагом `no_view_cargo_price`, и скрытое значение подписывается
 * прямо: прочерк здесь читался бы как «бесплатно», а не как «не показываем».
 */
export function CargoBlock({ auction }: { auction: AuctionDetailVm }) {
  const { cargo, restrictions } = auction

  const temperature =
    cargo.tempFrom == null && cargo.tempTo == null
      ? undefined
      : `${String(cargo.tempFrom ?? '…')} … ${String(cargo.tempTo ?? '…')} °C`

  return (
    <Card title="Груз и транспорт">
      <DataList>
        <DataRow label="Наименование">{cargo.name}</DataRow>
        <DataRow label="Тип кузова">{cargo.bodyType}</DataRow>
        <DataRow label="Вес">
          {cargo.weightTons === null ? undefined : formatWeight(cargo.weightTons)}
        </DataRow>
        <DataRow label="Объём">
          {cargo.volumeM3 === null ? undefined : formatVolume(cargo.volumeM3)}
        </DataRow>
        <DataRow label="Расстояние">
          {cargo.distanceKm === null ? undefined : formatDistance(cargo.distanceKm)}
        </DataRow>
        <DataRow label="Машин">{cargo.truckCount}</DataRow>
        <DataRow label="Стоимость груза">
          {restrictions.noViewCargoPrice ? (
            <span className="text-slate-500">Скрыта организатором</span>
          ) : cargo.price === null ? undefined : (
            formatMoney(cargo.price, cargo.currency)
          )}
        </DataRow>
        <DataRow label="Температурный режим">{temperature}</DataRow>
        <DataRow label="Способы погрузки">
          {cargo.loadingTypes.length > 0 ? cargo.loadingTypes.join(', ') : undefined}
        </DataRow>
        <DataRow label="Документы">
          {cargo.docs.length > 0 ? cargo.docs.join(', ') : undefined}
        </DataRow>
        {cargo.containered && (
          <DataRow label="Контейнер">
            {[cargo.containerType, cargo.containerSize].filter((part) => part !== null).join(' · ')}
          </DataRow>
        )}
      </DataList>

      {cargo.isInternational && (
        <div className="mt-3">
          <Badge tone="info">Международная перевозка</Badge>
        </div>
      )}

      <h3 className="mt-5 mb-3 text-xs font-semibold tracking-wide text-slate-500 uppercase">
        Требования к машине
      </h3>
      {cargo.car === null ? (
        // `CarRequirements` объявлена nullable на уровне схемы: отсутствие блока —
        // это «требований нет», а не «данные потерялись».
        <p className="text-sm text-slate-500">Особых требований нет</p>
      ) : (
        <DataList>
          <DataRow label="Тип">{cargo.car.type}</DataRow>
          <DataRow label="Грузоподъёмность">
            {cargo.car.weightTons === null ? undefined : formatWeight(cargo.car.weightTons)}
          </DataRow>
          <DataRow label="Объём кузова">
            {cargo.car.volumeM3 === null ? undefined : formatVolume(cargo.car.volumeM3)}
          </DataRow>
          <DataRow label="Габариты (Д × Ш × В)">
            {cargo.car.lengthM === null && cargo.car.widthM === null && cargo.car.heightM === null
              ? undefined
              : formatDimensions(cargo.car.lengthM, cargo.car.widthM, cargo.car.heightM)}
          </DataRow>
        </DataList>
      )}
    </Card>
  )
}
