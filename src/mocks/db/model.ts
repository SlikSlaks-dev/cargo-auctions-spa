import type {
  AuctionStatus,
  AuctionType,
  BidMeasurementType,
  PaymentDelayType,
} from '@/shared/contract/enums'
import type { components } from '@/shared/contract/generated'

/**
 * Внутренняя модель мок-«бэкенда».
 *
 * Хранится одна запись на аукцион, из которой строятся обе проекции — элемент списка
 * и детальный ответ. Это принципиально: контракт описывает их разными наборами полей,
 * и если хранить две независимые копии, то после установки ставки список и детальная
 * покажут разное.
 *
 * Изменяемая часть — только `price` и `bets`. Всё «своё» (`your`, `place`, `is_bidder`,
 * `status_mobile`) не хранится, а вычисляется от ставок и текущего пользователя при
 * каждой проекции: иначе пришлось бы поддерживать согласованность вручную в нескольких
 * местах, что и есть источник рассогласования.
 *
 * Цены хранятся **с НДС** — это допущение о базе ввода ставки, отправленное вопросом
 * команде. Значения без НДС вычисляются проекцией.
 */

type Schemas = components['schemas']

/** Проекции возвращают ровно типы контракта, а не наши DTO. */
export type ApiListItem = Schemas['AuctionListItem']
export type ApiDetail = Schemas['AuctionShowResponse']
export type ApiBetItem = Schemas['BetItem']
export type ApiListMeta = Schemas['AuctionListMeta']
export type ApiRoutePoint = Schemas['RoutePoint']
export type ApiContact = Schemas['Contact']
export type ApiAdmittedOrganization = Schemas['AdmittedOrganization']

export type Participant = {
  subscriberId: number
  organizationId: number
  organizationInn: string
  organizationName: string
  contactName: string
  contactPhone: string
}

export type BetRecord = {
  id: number
  createdAt: string
  participant: Participant
  /** Цена с НДС; вариант без НДС считается проекцией. */
  priceWithVat: number
  /** Отклонена организатором. Отдельного признака «отменена» контракт не даёт. */
  isRejected: boolean
  isCounter: boolean
  cancelReason: string
  transporterComment: string | null
  runNumber: number
  vatRate: string
  paymentType: string
}

/**
 * Изменяемые цены, всё с НДС. `available` здесь нет намеренно: доступная цена —
 * функция от типа аукциона, текущей цены и шага, и вычисляется тем же кодом
 * (`suggestBetPrice`), который подсказывает цену в форме. Хранить её отдельно значило бы
 * держать две реализации одного правила.
 */
export type MutablePrice = {
  start: number | null
  current: number | null
  min: number | null
  max: number | null
  step: number | null
}

/** Как эндпоинт должен вести себя вместо возврата данных. */
export type FailureMode = 'not-found' | 'unavailable' | 'unauthorized'

export type AuctionRecord = {
  id: number
  orderUid: string
  cargoNum: string
  aucType: AuctionType
  status: AuctionStatus

  createdAt: string
  cargoDate: string
  startTime: string
  stopTime: string

  /** Флаги ограничений из DTO — от них зависит вся логика доступности в интерфейсе. */
  flags: {
    canSetBet: boolean
    allowCounterBets: boolean
    /** Объявлен в контракте дважды: в корне ответа и в `trading`. Храним один раз. */
    hideBetsHistory: boolean
    hidePlaces: boolean
    noViewCargoPrice: boolean
    hidePointsAddressAndContacts: boolean
    isHideOrganization: boolean
    isAvailable: boolean
    isAccredited: boolean
    isFavorite: boolean
    sendDealBeforeLoad: boolean
  }

  price: MutablePrice
  bidMeasurementType: BidMeasurementType | null

  organizer: {
    subscriberId: number
    subscriberCode: string
    infobaseCode: string
    organizationId: number
    organizationName: string
    organizationInn: string
    organizationKpp: string
  }

  contacts: ApiContact[]

  cargo: {
    name: string
    weightTons: number
    volumeM3: number
    bodyType: string
    truckCount: number
    /** Цена груза; в контракте строкой, скрывается флагом `noViewCargoPrice`. */
    priceRub: number
    /** `null` или 0 означает «нет данных» — тогда цена за км не считается. */
    distanceKm: number | null
    isInternational: boolean
    containered: boolean
    containerType: string | null
    containerSize: string | null
    incoterms: string
    tempFrom: number | null
    tempTo: number | null
    loadingTypes: { side: boolean; top: boolean; rear: boolean; full: boolean }
    docs: { tir: boolean; cmr: boolean; t1: boolean; med: boolean }
    /** `null` — требований к ТС нет. В детальной это nullable через саму схему. */
    car: { type: string; weight: number | null; volume: number | null } | null
  }

  payment: {
    form: string
    condition: string | null
    conditionPredefined: string | null
    delay: number | null
    delayType: PaymentDelayType | null
    prepay: string | null
    consignor: string
    consignee: string
  }

  routes: ApiRoutePoint[]
  admittedOrganizations: ApiAdmittedOrganization[]
  assembly: { num: string | null; date: string | null }
  isAssembly: boolean
  prioritySort: number
  direction: string
  comment: string

  settings: {
    prolongAfterBet: number | null
    winnerConfirm: number | null
    winnerCounterMode: number | null
    transmissionTimeIn: number | null
    coefficient: number | null
  }

  bets: BetRecord[]

  /** Аукционы, на которых демонстрируются состояния ошибок. */
  failure: FailureMode | null
}
