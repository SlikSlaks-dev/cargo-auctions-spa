import type { AuctionDetailVm, RoutePointVm } from '@/entities/auction/model/auction-detail.vm'
import { cn } from '@/shared/lib/cn'
import { formatDateTime, formatText, formatVolume, formatWeight } from '@/shared/lib/format'
import { Badge } from '@/shared/ui/badge'
import { Card } from '@/shared/ui/card'
import { StateMessage } from '@/shared/ui/state-message'

/**
 * Маршрут со всеми точками.
 *
 * В списке маршрут был парой «погрузка → выгрузка», здесь — плоский `routes[]`
 * с типом операции у каждой точки. Показываются все точки, а не первая и последняя:
 * у половины заявок в середине маршрута стоят догрузки, и сворачивать их в стрелку
 * значит терять смысл заявки.
 */

function PointCard({ point }: { point: RoutePointVm }) {
  const cargoParts = [
    point.cargo?.name,
    point.cargo?.weightTons == null ? null : formatWeight(point.cargo.weightTons),
    point.cargo?.volumeM3 == null ? null : formatVolume(point.cargo.volumeM3),
    point.cargo?.packageName,
  ].filter((part): part is string => part != null)

  return (
    <li className="relative pl-6">
      {/* Линия и точка таймлайна: чисто декоративные, поэтому скрыты от скринридера. */}
      <span
        aria-hidden
        className={cn(
          'absolute top-1.5 left-0 size-3 rounded-full ring-2 ring-white ring-inset',
          point.opType === 'Loading' ? 'bg-slate-900' : 'bg-slate-400',
        )}
      />
      <div className="space-y-1">
        <div className="flex flex-wrap items-center gap-2">
          <Badge tone={point.opType === 'Loading' ? 'info' : 'neutral'}>{point.opTypeLabel}</Badge>
          <span className="font-medium">{formatText(point.city)}</span>
          {point.startDate !== null && (
            <span className="tabular text-sm text-slate-500">
              {formatDateTime(point.startDate)}
              {point.endDate !== null && ` – ${formatDateTime(point.endDate)}`}
            </span>
          )}
        </div>

        {point.address !== null && <p className="text-sm text-slate-600">{point.address}</p>}

        {cargoParts.length > 0 && (
          <p className="text-sm text-slate-600">{cargoParts.join(' · ')}</p>
        )}
        {point.cargo?.oversized === true && <Badge tone="warning">Негабарит</Badge>}

        {(point.contactName !== null || point.contactPhone !== null) && (
          <p className="text-sm text-slate-600">
            {[point.contactName, point.contactPhone].filter((part) => part !== null).join(' · ')}
          </p>
        )}

        {point.contractor !== null && (
          <p className="text-xs text-slate-500">Контрагент: {point.contractor}</p>
        )}
        {point.comment !== null && <p className="text-sm text-slate-500">{point.comment}</p>}
      </div>
    </li>
  )
}

export function RouteBlock({ auction }: { auction: AuctionDetailVm }) {
  return (
    <Card title="Маршрут">
      {auction.route.length === 0 ? (
        <StateMessage
          title="Маршрут не указан"
          description="Ответ сервиса не содержит ни одной точки."
          className="border-0 py-6"
        />
      ) : (
        <div className="space-y-3">
          {auction.restrictions.hideContacts && (
            <p className="text-sm text-slate-500">
              Адреса точек и контакты скрыты организатором — города и даты остаются.
            </p>
          )}
          <ol className="space-y-4 border-l border-slate-200 pl-1.5">
            {auction.route.map((point) => (
              <PointCard key={point.key} point={point} />
            ))}
          </ol>
        </div>
      )}
    </Card>
  )
}
