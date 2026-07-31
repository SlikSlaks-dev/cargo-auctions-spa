import type { AuctionDetailVm } from '@/entities/auction/model/auction-detail.vm'
import { EM_DASH, formatDateTime, formatMoney, formatPricePerKm, NBSP } from '@/shared/lib/format'
import { Badge } from '@/shared/ui/badge'
import { Card } from '@/shared/ui/card'
import { DataList, DataRow } from '@/shared/ui/data-list'

/**
 * Параметры торгов и цены.
 *
 * Цены показываются парами «с НДС / без НДС»: в контракте у каждой суммы есть двойник
 * с суффиксом `_no_vat`, а какая из них база для ставки — контракт не говорит. Пока
 * ответа нет, показываются обе, а ввод принимается с НДС (допущение №1 в README).
 *
 * `winner_confirm`, `winner_counter_mode` и `coefficient` выводятся с нейтральными
 * подписями: описаний у них в схеме нет, и придумывать смысл числу опаснее, чем
 * показать его как есть.
 */

function PriceCell({
  label,
  value,
  noVat,
  currency,
  accent = false,
}: {
  label: string
  value: number | null
  noVat: number | null
  currency: string | null
  accent?: boolean
}) {
  return (
    <div className="min-w-0">
      <p className="text-xs text-slate-500">{label}</p>
      <p className={accent ? 'tabular text-lg font-semibold' : 'tabular text-sm font-medium'}>
        {value === null ? EM_DASH : formatMoney(value, currency)}
      </p>
      <p className="tabular text-xs text-slate-500">
        {noVat === null ? EM_DASH : `${formatMoney(noVat, currency)} без${NBSP}НДС`}
      </p>
    </div>
  )
}

export function TradingBlock({ auction }: { auction: AuctionDetailVm }) {
  const { price, settings, ownBet, payment } = auction
  const currency = payment.currencyCode

  return (
    <Card title="Торги">
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
        <PriceCell
          label="Текущая цена"
          value={price.current}
          noVat={price.currentNoVat}
          currency={currency}
          accent
        />
        <PriceCell
          label="Доступная цена"
          value={price.available}
          noVat={price.availableNoVat}
          currency={currency}
          accent
        />
        <PriceCell
          label="Стартовая цена"
          value={price.start}
          noVat={price.startNoVat}
          currency={currency}
        />
        <PriceCell label="Шаг" value={price.step} noVat={price.stepNoVat} currency={currency} />
        <PriceCell label="Минимум" value={price.min} noVat={price.minNoVat} currency={currency} />
        <PriceCell label="Максимум" value={price.max} noVat={price.maxNoVat} currency={currency} />
      </div>

      <hr className="my-4 border-slate-100" />

      <DataList>
        <DataRow label="Тип аукциона">{auction.aucTypeLabel}</DataRow>
        <DataRow label="Статус аукциона">
          <Badge tone={auction.statusTone}>{auction.statusLabel}</Badge>
        </DataRow>
        <DataRow label="Начало торгов">
          {auction.startTime === null ? undefined : formatDateTime(auction.startTime)}
        </DataRow>
        <DataRow label="Окончание торгов">
          {auction.stopTime === null ? undefined : formatDateTime(auction.stopTime)}
        </DataRow>
        <DataRow label="Ставка измеряется">{auction.measurementLabel}</DataRow>
        <DataRow label="Цена за километр">
          {price.pricePerKm === null ? undefined : formatPricePerKm(price.pricePerKm, currency)}
        </DataRow>
        <DataRow label="Продление после ставки">
          {settings.prolongAfterBet === null
            ? undefined
            : `${String(settings.prolongAfterBet)}${NBSP}мин`}
        </DataRow>
        <DataRow label="Время на передачу">
          {settings.transmissionTimeIn === null
            ? undefined
            : `${String(settings.transmissionTimeIn)}${NBSP}мин`}
        </DataRow>
        {/* Ниже — поля без описания в схеме. Подписи нейтральные, значения как есть. */}
        <DataRow label="Подтверждение победителя">{settings.winnerConfirm}</DataRow>
        <DataRow label="Режим встречных ставок">{settings.winnerCounterMode}</DataRow>
        <DataRow label="Коэффициент">{settings.coefficient}</DataRow>
        <DataRow label="Встречные ставки">
          {auction.allowCounterBets ? 'разрешены' : 'не разрешены'}
        </DataRow>
      </DataList>

      <hr className="my-4 border-slate-100" />

      <div className="space-y-2">
        <h3 className="text-xs font-semibold tracking-wide text-slate-500 uppercase">Моя ставка</h3>
        {ownBet === null ? (
          // Блок `your` отсутствует целиком — это «неизвестно», а не «ставки нет».
          <p className="text-sm text-slate-500">
            Сервис не сообщил состояние вашей ставки по этому аукциону
          </p>
        ) : ownBet.hasBet ? (
          <div className="flex flex-wrap items-center gap-3">
            <span className="tabular text-sm font-medium">
              {formatMoney(ownBet.lastBet, currency)}
              {/* База НДС берётся из `is_last_bet_with_vat`. Если поле не пришло,
                  подпись не ставится: угадывать базу у суммы денег нельзя. */}
              {ownBet.isLastBetWithVat !== null &&
                `${NBSP}${ownBet.isLastBetWithVat ? 'с' : 'без'}${NBSP}НДС`}
            </span>
            <span className="tabular text-xs text-slate-500">
              {ownBet.lastBetWithVat === null
                ? EM_DASH
                : `${formatMoney(ownBet.lastBetWithVat, currency)} с${NBSP}НДС`}
            </span>
            <Badge tone={auction.tradingStatusTone}>{auction.tradingStatusLabel}</Badge>
            {ownBet.isWin && <Badge tone="success">Победитель</Badge>}
          </div>
        ) : (
          <p className="text-sm text-slate-500">Вы ещё не делали ставок</p>
        )}
      </div>
    </Card>
  )
}
