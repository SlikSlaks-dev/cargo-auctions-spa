import {
  AUCTION_STATUS_LABEL,
  AUCTION_TYPE_LABEL,
  TRADING_STATUS_LABEL,
  type AuctionStatus,
  type AuctionType,
  type TradingStatus,
} from '@/shared/contract/enums'
import type { BadgeTone } from '@/shared/ui/badge'
import { emptyToNull, zeroToNull } from '@/shared/lib/normalize'

import type { AuctionListItemDto } from './auction-list.dto'
import { AUCTION_STATUS_TONE, TRADING_STATUS_TONE } from './status-tone'

/**
 * Приведение элемента списка к виду, пригодному для карточки.
 *
 * Маппер отвечает за три вещи, которые нельзя оставлять компоненту:
 *
 * 1. Нормализацию «пустых» значений контракта. Пустая строка и ноль означают отсутствие
 *    данных, и различать это должен один слой, а не каждое место вывода.
 * 2. Трёхзначные признаки. `trading.your` объявлен как `oneOf + nullable`, поэтому «моя
 *    ставка» имеет три состояния: есть, нет, неизвестно. Схлопывать их в булево нельзя —
 *    «неизвестно» и «нет» подписываются по-разному.
 * 3. Выбор главного действия. Это правило домена, а не вёрстки, и его надо тестировать
 *    отдельно от компонента.
 *
 * Маппер списка отдельный от маппера детальной намеренно: контракт описывает те же
 * сущности разными наборами полей, и общий маппер означал бы враньё в типах.
 */

export type AuctionPrimaryAction =
  | { kind: 'place-bet'; label: string }
  | { kind: 'edit-bet'; label: string }
  | { kind: 'view-bets'; label: string }
  | { kind: 'disabled'; label: string }

export type AuctionListItemVm = {
  /** Ключ и адрес детальной. Все эндпоинты принимают uuid, а не числовой `id`. */
  auctionUuid: string
  cargoNum: string | null

  aucType: AuctionType
  aucTypeLabel: string

  status: AuctionStatus
  statusLabel: string
  statusTone: BadgeTone

  tradingStatus: TradingStatus
  tradingStatusLabel: string
  tradingStatusTone: BadgeTone

  loadCity: string | null
  loadAddress: string | null
  loadDate: string | null
  loadPointsCount: number | null
  unloadCity: string | null
  unloadAddress: string | null
  unloadDate: string | null
  unloadPointsCount: number | null

  cargoName: string | null
  weightTons: number | null
  volumeM3: number | null
  bodyType: string | null
  truckCount: number | null

  currentPrice: number | null
  currentPriceNoVat: number | null
  pricePerKm: number | null
  currencyCode: string | null

  /** `null` — контракт не сказал, есть ли своя ставка: блок `your` может отсутствовать. */
  hasOwnBet: boolean | null
  ownLastBet: number | null
  /**
   * Включает ли `ownLastBet` НДС. Отдельное поле контракта `is_last_bet_with_vat`,
   * и оно живёт не в `your`, а рядом, в самом `trading`. `null` — база неизвестна.
   *
   * Без него карточка печатала сумму своей ставки без подписи рядом с текущей ценой,
   * а базы у них разные: в `your.last_bet` контракт кладёт сумму без НДС, в
   * `price.current` — с НДС. У лидирующего участника это одна и та же ставка,
   * показанная двумя разными числами.
   */
  ownLastBetWithVat: boolean | null

  stopTime: string | null
  canSetBet: boolean
  isAvailable: boolean
  isBidder: boolean
  isFavorite: boolean

  primaryAction: AuctionPrimaryAction
}

/**
 * Главное действие карточки.
 *
 * Правило выведено из требования задания «Сделать ставку», «Изменить ставку»,
 * «Смотреть ставки» или disabled и из флагов контракта. Порядок проверок важен:
 * возможность поставить ставку сильнее факта участия.
 *
 * Оговорка, которая пойдёт в README: решить между «Смотреть ставки» и disabled
 * до конца нельзя. Признак `hide_bets_history` есть только в детальной, поэтому
 * список не знает, доступна ли история. Выбрано показывать переход и обрабатывать
 * скрытие уже на детальной — иначе кнопка исчезала бы у аукционов, где история открыта.
 */
function derivePrimaryAction(input: {
  canSetBet: boolean
  hasOwnBet: boolean | null
  isBidder: boolean
  isAvailable: boolean
  status: AuctionStatus
}): AuctionPrimaryAction {
  if (input.canSetBet) {
    return input.hasOwnBet === true
      ? { kind: 'edit-bet', label: 'Изменить ставку' }
      : { kind: 'place-bet', label: 'Сделать ставку' }
  }

  if (input.isBidder || input.hasOwnBet === true) {
    return { kind: 'view-bets', label: 'Смотреть ставки' }
  }

  const finished: AuctionStatus[] = ['Finished', 'Canceled', 'Stopped']
  if (finished.includes(input.status)) {
    return { kind: 'disabled', label: 'Торги завершены' }
  }

  return { kind: 'disabled', label: input.isAvailable ? 'Ставки закрыты' : 'Недоступен' }
}

export function toAuctionListItemVm(dto: AuctionListItemDto): AuctionListItemVm {
  const trading = dto.trading
  const price = trading?.price ?? null
  const your = trading?.your ?? null

  const status = trading?.status ?? 'Unknown'
  const tradingStatus = trading?.status_mobile ?? 'Unknown'

  const canSetBet = trading?.can_set_bet === true
  const isAvailable = trading?.is_available === true
  const isBidder = trading?.is_bidder === true
  // Отсутствие блока `your` — это «неизвестно», а не «ставки нет».
  const hasOwnBet = your === null ? null : your.bet === true

  return {
    auctionUuid: dto.main?.order_uid ?? '',
    cargoNum: emptyToNull(dto.main?.cargo_num),

    aucType: dto.main?.auc_type ?? 'Unknown',
    aucTypeLabel: AUCTION_TYPE_LABEL[dto.main?.auc_type ?? 'Unknown'],

    status,
    statusLabel: AUCTION_STATUS_LABEL[status],
    statusTone: AUCTION_STATUS_TONE[status],

    tradingStatus,
    tradingStatusLabel: TRADING_STATUS_LABEL[tradingStatus],
    tradingStatusTone: TRADING_STATUS_TONE[tradingStatus],

    loadCity: emptyToNull(dto.route?.load?.city),
    loadAddress: emptyToNull(dto.route?.load?.address),
    loadDate: emptyToNull(dto.route?.load?.date),
    loadPointsCount: zeroToNull(dto.route?.load?.points_count),
    unloadCity: emptyToNull(dto.route?.unload?.city),
    unloadAddress: emptyToNull(dto.route?.unload?.address),
    unloadDate: emptyToNull(dto.route?.unload?.date),
    unloadPointsCount: zeroToNull(dto.route?.unload?.points_count),

    cargoName: emptyToNull(dto.cargo?.name),
    weightTons: dto.cargo?.weight ?? null,
    volumeM3: dto.cargo?.volume ?? null,
    bodyType: emptyToNull(dto.cargo?.body_type),
    truckCount: zeroToNull(dto.cargo?.truck_count),

    currentPrice: price?.current ?? null,
    currentPriceNoVat: price?.current_no_vat ?? null,
    // Ноль в контракте означает «расстояние неизвестно», а не нулевую цену за км.
    pricePerKm: zeroToNull(dto.main?.price_per_km),
    currencyCode: emptyToNull(dto.payment?.currency_code),

    hasOwnBet,
    ownLastBet: your?.last_bet ?? null,
    ownLastBetWithVat: trading?.is_last_bet_with_vat ?? null,

    stopTime: emptyToNull(trading?.stop_time),
    canSetBet,
    isAvailable,
    isBidder,
    isFavorite: trading?.is_favorite === true,

    primaryAction: derivePrimaryAction({ canSetBet, hasOwnBet, isBidder, isAvailable, status }),
  }
}
