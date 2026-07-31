import { Link } from '@tanstack/react-router'

import {
  EM_DASH,
  formatMoney,
  formatPricePerKm,
  formatShortDate,
  formatText,
  formatVolume,
  formatWeight,
  NBSP,
} from '@/shared/lib/format'
import { Badge } from '@/shared/ui/badge'
import { Button } from '@/shared/ui/button'
import { buttonClassName } from '@/shared/ui/button-class'

import type { AuctionListItemVm } from '../model/auction-list.vm'

/**
 * Карточка аукциона в списке.
 *
 * Вся карточка кликабельна, но действие внутри остаётся отдельной кнопкой. Сделано
 * растянутой ссылкой (`after:absolute after:inset-0`), а не оборачиванием карточки
 * в `<a>`: вложенные интерактивные элементы внутри ссылки — невалидная разметка,
 * и с клавиатуры такая пара ведёт себя непредсказуемо.
 */

type AuctionCardProps = {
  item: AuctionListItemVm
  /**
   * Шаг ставки. Приходит извне, потому что в `AuctionListItem` его нет вовсе — только
   * в детальной. Значение берётся из кеша, прогретого префетчем; если его там нет,
   * поле не показывается. Подробности расхождения — в README.
   */
  step?: number | null
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="min-w-0">
      <dt className="text-xs text-slate-500">{label}</dt>
      <dd className="truncate text-sm text-slate-900">{children}</dd>
    </div>
  )
}

export function AuctionCard({ item, step = null }: AuctionCardProps) {
  const { primaryAction } = item

  const cargoParts = [
    item.cargoName,
    item.weightTons === null ? null : formatWeight(item.weightTons),
    item.volumeM3 === null ? null : formatVolume(item.volumeM3),
    item.bodyType,
  ].filter((part): part is string => part !== null)

  return (
    <article className="relative flex flex-col gap-3 rounded-lg border border-slate-200 bg-white p-4 transition-shadow focus-within:ring-2 focus-within:ring-slate-900/10 hover:shadow-md sm:flex-row sm:justify-between">
      <div className="flex min-w-0 flex-1 flex-col gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <Link
            to="/auctions/$auctionUuid"
            params={{ auctionUuid: item.auctionUuid }}
            className="font-semibold tracking-tight after:absolute after:inset-0 hover:underline"
          >
            {formatText(item.cargoNum)}
          </Link>
          <Badge tone="neutral">{item.aucTypeLabel}</Badge>
          <Badge tone={item.statusTone}>{item.statusLabel}</Badge>
          {item.tradingStatus === 'NotParticipating' ? null : (
            <Badge tone={item.tradingStatusTone}>{item.tradingStatusLabel}</Badge>
          )}
        </div>

        <p className="flex flex-wrap items-baseline gap-x-2 text-sm">
          <span className="font-medium">{formatText(item.loadCity)}</span>
          <span className="text-slate-400" aria-label="в">
            →
          </span>
          <span className="font-medium">{formatText(item.unloadCity)}</span>
          <span className="tabular text-slate-500">
            {formatShortDate(item.loadDate)} – {formatShortDate(item.unloadDate)}
          </span>
          {item.unloadPointsCount !== null && item.unloadPointsCount > 1 && (
            <span className="text-slate-500">· точек: {item.unloadPointsCount}</span>
          )}
        </p>

        <p className="truncate text-sm text-slate-600">
          {cargoParts.length > 0 ? cargoParts.join(' · ') : EM_DASH}
        </p>
      </div>

      <div className="flex shrink-0 flex-col items-start gap-3 sm:items-end">
        <dl className="flex gap-4 sm:justify-end sm:text-right">
          <Field label="Текущая цена">
            <span className="tabular font-semibold">
              {formatMoney(item.currentPrice, item.currencyCode)}
            </span>
          </Field>
          <Field label="За км">
            <span className="tabular">{formatPricePerKm(item.pricePerKm, item.currencyCode)}</span>
          </Field>
          {step !== null && (
            <Field label="Шаг">
              <span className="tabular">{formatMoney(step, item.currencyCode)}</span>
            </Field>
          )}
        </dl>

        <div className="relative flex items-center gap-2">
          {item.hasOwnBet === true && (
            <Badge tone="info">
              Моя ставка {formatMoney(item.ownLastBet, item.currencyCode)}
              {/*
                База НДС подписывается по `is_last_bet_with_vat`, как и на детальной.
                Без подписи карточка ставит рядом две суммы в разных базах — текущую
                цену с НДС и свою ставку без него, — и у лидирующего участника это
                одна и та же ставка, напечатанная дважды разными числами.
                Если поле не пришло, база неизвестна и подпись не ставится: угадывать
                её у суммы денег нельзя.
              */}
              {item.ownLastBetWithVat !== null &&
                `${NBSP}${item.ownLastBetWithVat ? 'с' : 'без'}${NBSP}НДС`}
            </Badge>
          )}
          {item.hasOwnBet === null && <Badge tone="neutral">Ставка неизвестна</Badge>}

          {primaryAction.kind === 'disabled' ? (
            <Button size="sm" disabled>
              {primaryAction.label}
            </Button>
          ) : primaryAction.kind === 'view-bets' ? (
            <Link
              to="/auctions/$auctionUuid"
              params={{ auctionUuid: item.auctionUuid }}
              className={buttonClassName({ variant: 'secondary', size: 'sm' })}
            >
              {primaryAction.label}
            </Link>
          ) : (
            <Link
              to="/auctions/$auctionUuid/bet"
              params={{ auctionUuid: item.auctionUuid }}
              className={buttonClassName({ size: 'sm' })}
            >
              {primaryAction.label}
            </Link>
          )}
        </div>
      </div>
    </article>
  )
}
