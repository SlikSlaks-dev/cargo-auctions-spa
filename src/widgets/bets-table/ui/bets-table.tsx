import { useQuery } from '@tanstack/react-query'
import { useMemo, useState } from 'react'

import { auctionBetsQuery } from '@/entities/bet/api/bet-queries'
import { toBetListVm, type BetVm } from '@/entities/bet/model/bet.vm'
import { cn } from '@/shared/lib/cn'
import { EM_DASH, formatDateTime, formatMoney, formatText, NBSP } from '@/shared/lib/format'
import { Badge } from '@/shared/ui/badge'
import { Card } from '@/shared/ui/card'
import { Checkbox } from '@/shared/ui/checkbox'
import { QueryError } from '@/shared/ui/query-error'
import { Skeleton } from '@/shared/ui/skeleton'
import { StateMessage } from '@/shared/ui/state-message'

/**
 * История ставок аукциона.
 *
 * Три вещи, определяющие поведение блока:
 *
 * 1. **Скрытая история не запрашивается.** При `hide_bets_history` запрос не уходит
 *    вовсе, а не отправляется и прячется в вёрстке: иначе данные, которые организатор
 *    закрыл, всё равно лежали бы в кеше вкладки и в панели сети.
 * 2. **Отменённые — по переключателю.** Контракт отдаёт их только при `?all=true`,
 *    то есть это другой запрос, а не фильтрация на клиенте.
 * 3. **Своей ставки в таблице не отмечено.** Клиент не знает своего `subscriber_id`:
 *    схемы авторизации в контракте нет. Своя ставка показана отдельным блоком
 *    в «Торгах», где её сообщает сам сервер через `trading.your`.
 */

export type BetsTableProps = {
  auctionUuid: string
  hideBetsHistory: boolean
  hidePlaces: boolean
  currencyCode: string | null
}

function BetRow({
  bet,
  currencyCode,
  hidePlaces,
}: {
  bet: BetVm
  currencyCode: string | null
  hidePlaces: boolean
}) {
  return (
    <tr className={cn('border-t border-slate-100', bet.isRejected && 'text-slate-400')}>
      {!hidePlaces && (
        <td className="tabular px-3 py-2 text-sm">{bet.place === null ? EM_DASH : bet.place}</td>
      )}
      <td className="px-3 py-2 text-sm">
        <span className={cn(!bet.isRejected && 'text-slate-900')}>
          {formatText(bet.organizationName)}
        </span>
        {bet.organizationInn !== null && (
          <span className="tabular block text-xs text-slate-500">ИНН {bet.organizationInn}</span>
        )}
        {bet.isCounter && (
          <Badge tone="info" className="mt-1">
            Встречная
          </Badge>
        )}
      </td>
      <td className="tabular px-3 py-2 text-right text-sm font-medium">
        {formatMoney(bet.priceWithVat, currencyCode)}
        {/*
          На узком экране колонка «Без НДС» не помещается и скрыта, но задание требует
          показывать обе базы. Поэтому сумма без НДС переезжает сюда же второй строкой,
          а не пропадает вместе с колонкой.
        */}
        <span className="block text-xs font-normal text-slate-500 sm:hidden">
          {formatMoney(bet.priceNoVat, currencyCode)} без{NBSP}НДС
        </span>
      </td>
      <td className="tabular hidden px-3 py-2 text-right text-sm text-slate-500 sm:table-cell">
        {formatMoney(bet.priceNoVat, currencyCode)}
      </td>
      <td className="tabular hidden px-3 py-2 text-sm text-slate-500 md:table-cell">
        {formatDateTime(bet.createdAt)}
      </td>
      {/*
        Состояние ставки, включая признак победителя. Бейдж «Победитель» стоит именно
        здесь, а не в ячейке места: место скрывается флагом `hide_places` вместе со всей
        колонкой, и признак победителя исчезал бы вместе с ним — хотя задание требует
        его отдельным пунктом и от скрытия мест он не зависит.
      */}
      <td className="px-3 py-2 text-sm">
        {bet.isRejected ? (
          <div className="space-y-1">
            <Badge tone="danger">Отменена</Badge>
            {/* Причина показывается, только если она непустая: контракт передаёт
                «причины нет» пустой строкой. */}
            {bet.cancelReason !== null && (
              <p className="text-xs text-slate-500">{bet.cancelReason}</p>
            )}
          </div>
        ) : bet.isWin ? (
          <Badge tone="success">Победитель</Badge>
        ) : (
          <span className="text-slate-400">{EM_DASH}</span>
        )}
      </td>
    </tr>
  )
}

export function BetsTable({
  auctionUuid,
  hideBetsHistory,
  hidePlaces,
  currencyCode,
}: BetsTableProps) {
  const [showRejected, setShowRejected] = useState(false)

  const betsQuery = useQuery({
    ...auctionBetsQuery(auctionUuid, { all: showRejected }),
    enabled: !hideBetsHistory,
  })

  const list = useMemo(
    () => (betsQuery.data === undefined ? null : toBetListVm(betsQuery.data)),
    [betsQuery.data],
  )

  if (hideBetsHistory) {
    return (
      <Card title="Ставки">
        <StateMessage
          title="История ставок скрыта"
          description="Организатор закрыл список ставок по этому аукциону. Своя ставка и текущая цена остаются видны."
          className="border-0 py-6"
        />
      </Card>
    )
  }

  const toggle = (
    <Checkbox
      label="Показать отменённые"
      checked={showRejected}
      onChange={(event) => {
        setShowRejected(event.target.checked)
      }}
    />
  )

  if (betsQuery.isPending) {
    return (
      <Card title="Ставки" action={toggle}>
        <div className="space-y-2" aria-busy="true" aria-label="Загрузка ставок">
          {Array.from({ length: 3 }, (_, index) => (
            <Skeleton key={index} className="h-10 w-full" />
          ))}
        </div>
      </Card>
    )
  }

  if (betsQuery.isError) {
    return (
      <Card title="Ставки" action={toggle}>
        <QueryError
          error={betsQuery.error}
          subject="ставки"
          className="border-0 py-6"
          onRetry={() => {
            void betsQuery.refetch()
          }}
        />
      </Card>
    )
  }

  if (list === null || list.bets.length === 0) {
    return (
      <Card title="Ставки" action={toggle}>
        <StateMessage
          title="Ставок пока нет"
          description={
            showRejected
              ? 'По этому аукциону не подано ни одной ставки — ни активной, ни отменённой.'
              : 'Вы можете стать первым участником торгов.'
          }
          className="border-0 py-6"
        />
      </Card>
    )
  }

  return (
    <Card title="Ставки" action={toggle} bodyClassName="p-0">
      <div className="flex flex-wrap gap-x-6 gap-y-1 px-4 py-3 text-sm text-slate-600">
        <span>
          Участников: <span className="tabular font-medium">{list.participantsCount}</span>
        </span>
        <span>
          Ставок: <span className="tabular font-medium">{list.activeCount}</span>
        </span>
        {list.rejectedCount > 0 && (
          <span className="text-slate-500">
            отменённых: <span className="tabular">{list.rejectedCount}</span>
          </span>
        )}
        {hidePlaces && <span className="text-slate-500">места скрыты организатором</span>}
      </div>

      {/* Таблица шире узкого экрана: прокрутка внутри блока, а не всей страницы. */}
      <div className="overflow-x-auto">
        <table className="w-full border-t border-slate-100">
          {/*
            Подпись таблицы: скринридер объявляет, что именно перечислено ниже.
            Порядок называется по факту: когда места скрыты, контракт присылает их
            пустыми, сортировать не по чему, и строки идут по времени подачи.
          */}
          <caption className="sr-only">
            {hidePlaces
              ? 'Ставки перевозчиков по аукциону в порядке подачи: места в рейтинге скрыты организатором'
              : 'Ставки перевозчиков по аукциону, отсортированные по месту в рейтинге'}
          </caption>
          <thead>
            <tr className="text-left text-xs text-slate-500">
              {!hidePlaces && <th className="px-3 py-2 font-medium">Место</th>}
              <th className="px-3 py-2 font-medium">Перевозчик</th>
              <th className="px-3 py-2 text-right font-medium">Цена с НДС</th>
              <th className="hidden px-3 py-2 text-right font-medium sm:table-cell">Без НДС</th>
              <th className="hidden px-3 py-2 font-medium md:table-cell">Время</th>
              <th className="px-3 py-2 font-medium">Состояние</th>
            </tr>
          </thead>
          <tbody>
            {list.bets.map((bet) => (
              <BetRow key={bet.key} bet={bet} currencyCode={currencyCode} hidePlaces={hidePlaces} />
            ))}
          </tbody>
        </table>
      </div>
    </Card>
  )
}
