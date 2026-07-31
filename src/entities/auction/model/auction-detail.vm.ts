import {
  AUCTION_STATUS_LABEL,
  AUCTION_TYPE_LABEL,
  BID_MEASUREMENT_LABEL,
  OPERATION_TYPE_LABEL,
  PAYMENT_DELAY_LABEL,
  TRADING_STATUS_LABEL,
  type AuctionStatus,
  type AuctionType,
  type BidMeasurementType,
  type OperationType,
  type TradingStatus,
} from '@/shared/contract/enums'
import { emptyToNull, parseDecimal, sumNullable, zeroToNull } from '@/shared/lib/normalize'
import type { BadgeTone } from '@/shared/ui/badge'

import type { AuctionDetailDto, RoutePointDto } from './auction-detail.dto'
import { AUCTION_STATUS_TONE, TRADING_STATUS_TONE } from './status-tone'

/**
 * Приведение ответа `GET /auctions/{auctionUuid}` к виду страницы.
 *
 * Маппер детальной отдельный от маппера списка: контракт описывает те же сущности
 * разными наборами полей, и общий маппер означал бы враньё в типах.
 *
 * Три вещи, которые здесь приходится собирать, а не читать:
 *
 * 1. **Груз.** `AuctionShowCargo` не содержит ни названия, ни веса, ни объёма — только
 *    цену, расстояние и требования к машине. Всё остальное лежит в `routes[].cargo`
 *    строками и собирается сложением.
 * 2. **Ограничения.** `hide_bets_history` объявлен дважды — в корне и в `trading`, —
 *    и приоритет контракт не задаёт. Принято: скрыто, если хотя бы одно `true`.
 * 3. **Порядок точек.** Гарантии порядка `routes[]` контракт не даёт, зато у точек есть
 *    `row_num`. Сортировка своя, устойчивая: точки без номера остаются в конце в том
 *    порядке, в каком пришли.
 */

export type AuctionRestrictions = {
  /** Форма ставки доступна. Единственный признак, по которому её вообще можно открыть. */
  canSetBet: boolean
  /** История ставок скрыта: корневой флаг или тот же флаг в `trading`. */
  hideBetsHistory: boolean
  /** Место в рейтинге скрыто. */
  hidePlaces: boolean
  /** Адреса точек и контакты скрыты. */
  hideContacts: boolean
  /** Цена груза скрыта. */
  noViewCargoPrice: boolean
}

export type ContactVm = {
  name: string | null
  phone: string | null
  workPhone: string | null
  email: string | null
}

export type RoutePointCargoVm = {
  name: string | null
  packageName: string | null
  weightTons: number | null
  volumeM3: number | null
  lengthM: number | null
  widthM: number | null
  heightM: number | null
  oversized: boolean
  packageAmount: number | null
}

export type RoutePointVm = {
  /** Ключ списка. `row_num` может отсутствовать, поэтому в ход идёт и позиция. */
  key: string
  rowNum: number | null
  opType: OperationType
  opTypeLabel: string
  city: string | null
  cityFullName: string | null
  /** `null`, если адреса скрыты флагом или их просто нет. */
  address: string | null
  startDate: string | null
  endDate: string | null
  comment: string | null
  contractor: string | null
  contractorInn: string | null
  contactName: string | null
  contactPhone: string | null
  cargo: RoutePointCargoVm | null
}

export type CarRequirementsVm = {
  type: string | null
  weightTons: number | null
  volumeM3: number | null
  lengthM: number | null
  widthM: number | null
  heightM: number | null
}

export type CargoVm = {
  /** Собрано из первой точки погрузки: в `cargo` названия нет. */
  name: string | null
  /** Сумма по точкам погрузки. */
  weightTons: number | null
  volumeM3: number | null
  bodyType: string | null
  truckCount: number | null
  distanceKm: number | null
  isInternational: boolean
  /** `null`, если цена скрыта флагом `no_view_cargo_price` или не задана. */
  price: number | null
  /** Валюта груза приходит числом, в оплате — строкой. Два представления одного кода. */
  currency: number | null
  tempFrom: number | null
  tempTo: number | null
  containered: boolean
  containerType: string | null
  containerSize: string | null
  /** Флаги схемы, развёрнутые в подписи: показывать нечего, если список пуст. */
  loadingTypes: string[]
  docs: string[]
  car: CarRequirementsVm | null
}

export type PaymentVm = {
  condition: string | null
  conditionPredefined: string | null
  form: string | null
  delay: number | null
  delayUnitLabel: string
  prepay: string | null
  currencyCode: string | null
}

export type TradingPriceVm = {
  start: number | null
  startNoVat: number | null
  current: number | null
  currentNoVat: number | null
  available: number | null
  availableNoVat: number | null
  min: number | null
  minNoVat: number | null
  max: number | null
  maxNoVat: number | null
  step: number | null
  stepNoVat: number | null
  /** Ноль означает «расстояние неизвестно», а не нулевую цену за километр. */
  pricePerKm: number | null
}

export type TradingSettingsVm = {
  prolongAfterBet: number | null
  winnerConfirm: number | null
  winnerCounterMode: number | null
  transmissionTimeIn: number | null
  coefficient: number | null
}

export type OwnBetVm = {
  hasBet: boolean
  lastBet: number | null
  lastBetWithVat: number | null
  /**
   * Включает ли `last_bet` НДС. Отдельное поле контракта `is_last_bet_with_vat`,
   * и оно nullable: `null` означает, что база неизвестна — подписывать сумму «с НДС»
   * или «без НДС» в этом случае нельзя, это была бы выдумка.
   */
  isLastBetWithVat: boolean | null
  isWin: boolean
}

export type OrganizerVm = {
  name: string | null
  inn: string | null
  kpp: string | null
  subscriberCode: string | null
}

export type AuctionDetailVm = {
  auctionUuid: string
  cargoNum: string | null
  cargoDate: string | null
  createdAt: string | null
  assemblyNum: string | null
  assemblyDate: string | null

  aucType: AuctionType
  aucTypeLabel: string

  status: AuctionStatus
  statusLabel: string
  statusTone: BadgeTone

  tradingStatus: TradingStatus
  tradingStatusLabel: string
  tradingStatusTone: BadgeTone

  startTime: string | null
  stopTime: string | null

  measurementType: BidMeasurementType
  measurementLabel: string

  organizer: OrganizerVm
  /** Пустой список, если контактов нет или они скрыты. */
  contacts: ContactVm[]
  route: RoutePointVm[]
  cargo: CargoVm
  payment: PaymentVm
  price: TradingPriceVm
  settings: TradingSettingsVm
  ownBet: OwnBetVm | null

  isBidder: boolean
  isFavorite: boolean
  allowCounterBets: boolean
  chatId: string | null

  restrictions: AuctionRestrictions
}

const LOADING_TYPE_LABEL = {
  side: 'боковая',
  top: 'верхняя',
  rear: 'задняя',
  full: 'полная',
} as const

const DOCS_LABEL = {
  tir: 'TIR',
  cmr: 'CMR',
  t1: 'T1',
  med: 'медкнижка',
} as const

/** Флаги схемы в список подписей. Отсутствующий и `false` — одно и то же. */
function flagLabels<T extends string>(
  flags: Partial<Record<T, boolean | undefined>> | undefined,
  labels: Record<T, string>,
  order: readonly T[],
): string[] {
  if (flags === undefined) return []
  return order.filter((key) => flags[key] === true).map((key) => labels[key])
}

function toRoutePointCargo(dto: RoutePointDto['cargo']): RoutePointCargoVm | null {
  if (dto === undefined) return null

  return {
    name: emptyToNull(dto.name),
    packageName: emptyToNull(dto.package_name),
    // Вес, объём и габариты приходят строками с тремя знаками после запятой.
    weightTons: parseDecimal(dto.weight),
    volumeM3: parseDecimal(dto.volume),
    lengthM: parseDecimal(dto.length),
    widthM: parseDecimal(dto.width),
    heightM: parseDecimal(dto.height),
    oversized: dto.oversized === true,
    packageAmount: dto.package_amount ?? null,
  }
}

/**
 * Порядок точек. `row_num` необязателен, поэтому сортировка устойчивая и по паре
 * «номер, исходная позиция»: точки без номера не должны перемешиваться между собой.
 */
function sortRoute(routes: readonly RoutePointDto[]): RoutePointDto[] {
  return routes
    .map((point, index) => ({ point, index }))
    .sort((left, right) => {
      const leftNum = left.point.row_num ?? Number.POSITIVE_INFINITY
      const rightNum = right.point.row_num ?? Number.POSITIVE_INFINITY
      return leftNum - rightNum || left.index - right.index
    })
    .map((entry) => entry.point)
}

export function toAuctionDetailVm(dto: AuctionDetailDto): AuctionDetailVm {
  const { main, trading, cargo, payment } = dto
  const price = trading.price
  const your = trading.your

  const status = trading.status ?? 'Unknown'
  const tradingStatus = trading.status_mobile ?? 'Unknown'
  const aucType = main.auc_type ?? 'Unknown'
  const measurementType = trading.bid_measurement_type ?? 'Unknown'

  const restrictions: AuctionRestrictions = {
    canSetBet: trading.can_set_bet === true,
    // Флаг объявлен дважды, приоритет не задан: скрыто, если хотя бы одно значение `true`.
    hideBetsHistory: dto.hide_bets_history === true || trading.hide_bets_history === true,
    hidePlaces: trading.hide_places === true,
    hideContacts: trading.hide_points_address_and_contacts === true,
    noViewCargoPrice: trading.no_view_cargo_price === true,
  }

  const route = sortRoute(dto.routes).map((point, index) => {
    const opType = point.op_type ?? 'Unknown'

    return {
      key: `${String(point.row_num ?? 'x')}-${String(index)}`,
      rowNum: point.row_num ?? null,
      opType,
      opTypeLabel: OPERATION_TYPE_LABEL[opType],
      city: emptyToNull(point.location?.city_name),
      cityFullName: emptyToNull(point.location?.city_full_name),
      // Адрес и контакты точки — ровно то, что закрывает флаг.
      address: restrictions.hideContacts ? null : emptyToNull(point.location?.loading_address),
      startDate: emptyToNull(point.start_date),
      endDate: emptyToNull(point.end_date),
      comment: emptyToNull(point.comment),
      contractor: emptyToNull(point.contractor),
      contractorInn: emptyToNull(point.contractor_inn),
      contactName: restrictions.hideContacts ? null : emptyToNull(point.contact?.name),
      contactPhone: restrictions.hideContacts ? null : emptyToNull(point.contact?.phone),
      cargo: toRoutePointCargo(point.cargo),
    }
  })

  const loadingPoints = route.filter((point) => point.opType === 'Loading')

  return {
    auctionUuid: main.order_uid ?? '',
    cargoNum: emptyToNull(main.cargo_num),
    cargoDate: emptyToNull(main.cargo_date),
    createdAt: emptyToNull(main.created_at),
    assemblyNum: emptyToNull(dto.assembly.num),
    assemblyDate: emptyToNull(dto.assembly.date),

    aucType,
    aucTypeLabel: AUCTION_TYPE_LABEL[aucType],

    status,
    statusLabel: AUCTION_STATUS_LABEL[status],
    statusTone: AUCTION_STATUS_TONE[status],

    tradingStatus,
    tradingStatusLabel: TRADING_STATUS_LABEL[tradingStatus],
    tradingStatusTone: TRADING_STATUS_TONE[tradingStatus],

    startTime: emptyToNull(trading.start_time),
    stopTime: emptyToNull(trading.stop_time),

    measurementType,
    measurementLabel: BID_MEASUREMENT_LABEL[measurementType],

    organizer: {
      name: emptyToNull(dto.organizer.organization_name),
      inn: emptyToNull(dto.organizer.organization_inn),
      kpp: emptyToNull(dto.organizer.organization_kpp),
      subscriberCode: emptyToNull(dto.organizer.subscriber_code),
    },

    /*
     * Контакты закрываются целиком: флаг называет их прямо. Сам организатор при этом
     * остаётся виден — в детальной нет `is_hide_organization` (он есть только в списке),
     * а скрывать название компании по флагу про адреса значило бы додумывать за контракт.
     */
    contacts: restrictions.hideContacts
      ? []
      : dto.contacts.map((contact) => ({
          name: emptyToNull(contact.name),
          phone: emptyToNull(contact.phone),
          workPhone: emptyToNull(contact.work_phone),
          email: emptyToNull(contact.email),
        })),

    route,

    cargo: {
      // Название — из первой точки погрузки: в самом `cargo` его нет.
      name: loadingPoints.find((point) => point.cargo?.name != null)?.cargo?.name ?? null,
      weightTons: sumNullable(loadingPoints.map((point) => point.cargo?.weightTons)),
      volumeM3: sumNullable(loadingPoints.map((point) => point.cargo?.volumeM3)),
      bodyType: emptyToNull(cargo.body_type),
      truckCount: zeroToNull(cargo.truck_count),
      distanceKm: zeroToNull(cargo.distance),
      isInternational: cargo.is_international === true,
      // Цена груза — строка. Скрыта флагом целиком, а не заменена нулём.
      price: restrictions.noViewCargoPrice ? null : parseDecimal(cargo.price),
      currency: cargo.currency ?? null,
      tempFrom: cargo.temp_from ?? null,
      tempTo: cargo.temp_to ?? null,
      containered: cargo.containered === true,
      containerType: emptyToNull(cargo.container_type),
      containerSize: emptyToNull(cargo.container_size),
      loadingTypes: flagLabels(cargo.loading_types, LOADING_TYPE_LABEL, [
        'side',
        'top',
        'rear',
        'full',
      ]),
      docs: flagLabels(cargo.docs, DOCS_LABEL, ['tir', 'cmr', 't1', 'med']),
      car:
        cargo.car == null
          ? null
          : {
              type: emptyToNull(cargo.car.type),
              weightTons: cargo.car.weight ?? null,
              volumeM3: cargo.car.volume ?? null,
              lengthM: cargo.car.length ?? null,
              widthM: cargo.car.width ?? null,
              heightM: cargo.car.height ?? null,
            },
    },

    payment: {
      condition: emptyToNull(payment.condition),
      conditionPredefined: emptyToNull(payment.condition_predefined),
      form: emptyToNull(payment.form),
      delay: payment.delay ?? null,
      delayUnitLabel: PAYMENT_DELAY_LABEL[payment.delay_type ?? 'Unknown'],
      prepay: emptyToNull(payment.prepay),
      currencyCode: emptyToNull(payment.currency_code),
    },

    price: {
      start: price?.start ?? null,
      startNoVat: price?.start_no_vat ?? null,
      current: price?.current ?? null,
      currentNoVat: price?.current_no_vat ?? null,
      available: price?.available ?? null,
      availableNoVat: price?.available_no_vat ?? null,
      min: price?.min ?? null,
      minNoVat: price?.min_no_vat ?? null,
      max: price?.max ?? null,
      maxNoVat: price?.max_no_vat ?? null,
      step: price?.step ?? null,
      stepNoVat: price?.step_no_vat ?? null,
      pricePerKm: zeroToNull(price?.price_per_km),
    },

    settings: {
      prolongAfterBet: trading.settings?.prolong_after_bet ?? null,
      winnerConfirm: trading.settings?.winner_confirm ?? null,
      winnerCounterMode: trading.settings?.winner_counter_mode ?? null,
      transmissionTimeIn: trading.settings?.transmission_time_in ?? null,
      coefficient: trading.settings?.coefficient ?? null,
    },

    // Отсутствие блока `your` — это «неизвестно», а не «ставки нет».
    ownBet:
      your === undefined
        ? null
        : {
            hasBet: your.bet === true,
            lastBet: your.last_bet ?? null,
            lastBetWithVat: your.last_bet_with_vat ?? null,
            // Признак живёт не в `your`, а рядом, в самом `trading`.
            isLastBetWithVat: trading.is_last_bet_with_vat ?? null,
            isWin: your.win === true,
          },

    isBidder: trading.is_bidder === true,
    isFavorite: trading.is_favorite === true,
    allowCounterBets: trading.allow_counter_bets === true,
    chatId: emptyToNull(trading.chat_id),

    restrictions,
  }
}
