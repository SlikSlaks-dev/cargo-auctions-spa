import { suggestBetPrice, type BetBounds } from '@/shared/contract/bet-rules'
import type { TradingStatus } from '@/shared/contract/enums'

import { CURRENCY_CODE, CURRENT_USER, VAT_RATE } from '../config'
import type {
  ApiBetItem,
  ApiDetail,
  ApiListItem,
  ApiRoutePoint,
  AuctionRecord,
  BetRecord,
} from './model'

/**
 * Проекции внутренней записи в ответы контракта.
 *
 * Всё «своё» и все производные величины считаются здесь, а не хранятся: место в рейтинге,
 * торговый статус пользователя, цены без НДС, цена за км. Так после установки ставки
 * список, детальная и история ставок гарантированно согласованы — источник один.
 */

function round2(value: number): number {
  return Math.round(value * 100) / 100
}

/** Цены хранятся с НДС; вариант без НДС — производная. */
function noVat(withVat: number | null): number | null {
  return withVat === null ? null : round2(withVat / (1 + VAT_RATE))
}

export function betBoundsOf(record: AuctionRecord): BetBounds {
  return {
    aucType: record.aucType,
    current: record.price.current,
    available: null,
    min: record.price.min,
    max: record.price.max,
    step: record.price.step,
  }
}

/** Доступная цена — то же вычисление, что подсказывает форма ставки. */
export function availablePriceOf(record: AuctionRecord): number | null {
  return suggestBetPrice(betBoundsOf(record))
}

/**
 * Ставки, участвующие в рейтинге. Отклонённые исключаются: место у них `null`,
 * и на текущую цену они не влияют.
 */
function activeBets(record: AuctionRecord): BetRecord[] {
  return record.bets.filter((bet) => !bet.isRejected)
}

/**
 * Порядок рейтинга зависит от типа аукциона, и это ещё одно допущение: контракт
 * не описывает, как считается `place`.
 *
 *   Up               — выше цена, тем лучше
 *   Down, Request    — ниже цена, тем лучше
 *   FixPrice         — цена у всех одна, выигрывает тот, кто раньше
 *
 * При равных ценах приоритет у более ранней ставки во всех случаях.
 */
export function rankedBets(record: AuctionRecord): BetRecord[] {
  const byTimeAsc = (left: BetRecord, right: BetRecord) =>
    left.createdAt === right.createdAt
      ? left.id - right.id
      : left.createdAt < right.createdAt
        ? -1
        : 1

  return [...activeBets(record)].sort((left, right) => {
    if (record.aucType === 'FixPrice') return byTimeAsc(left, right)

    const delta =
      record.aucType === 'Up'
        ? right.priceWithVat - left.priceWithVat
        : left.priceWithVat - right.priceWithVat

    return delta !== 0 ? delta : byTimeAsc(left, right)
  })
}

function placeOf(record: AuctionRecord, bet: BetRecord): number | null {
  if (bet.isRejected) return null
  const index = rankedBets(record).findIndex((candidate) => candidate.id === bet.id)
  return index === -1 ? null : index + 1
}

/** Победитель определён только на статусах, где торги уже не идут. */
function isWinnerDecided(record: AuctionRecord): boolean {
  return (
    record.status === 'DeterminateWinner' ||
    record.status === 'WaitDeal' ||
    record.status === 'InProgress' ||
    record.status === 'Finished'
  )
}

function ownBets(record: AuctionRecord): BetRecord[] {
  return record.bets.filter((bet) => bet.participant.subscriberId === CURRENT_USER.subscriberId)
}

/**
 * Участвует ли текущий пользователь в торгах.
 *
 * Вынесено отдельно, потому что признак нужен и проекциям, и фильтру `is_bidder`.
 * Пока это были два независимых выражения, они расходились: проекция считала участием
 * любую свою ставку, а фильтр — только неотменённую. Аукцион, где единственная ставка
 * пользователя отменена, показывал «участвую» на карточке и не попадал в выборку
 * по тому же признаку.
 *
 * Принято, что отменённая ставка участием остаётся: она была подана, и в истории
 * с `?all=true` она видна.
 */
export function isBidderOf(record: AuctionRecord): boolean {
  return ownBets(record).length > 0
}

function ownActiveBet(record: AuctionRecord): BetRecord | null {
  const own = activeBets(record).filter(
    (bet) => bet.participant.subscriberId === CURRENT_USER.subscriberId,
  )
  return own.at(-1) ?? null
}

/**
 * Торговый статус пользователя. Именно это поле обязано переключаться после установки
 * ставки — и у того, кто поставил, и у смещённого лидера.
 */
export function tradingStatusOf(record: AuctionRecord): TradingStatus {
  const own = ownActiveBet(record)
  if (own === null) return 'NotParticipating'

  const place = placeOf(record, own)
  if (place !== 1) return 'Losing'

  if (record.status === 'DeterminateWinner' || record.status === 'WaitDeal') return 'Winner'
  if (record.status === 'InProgress' || record.status === 'Finished') return 'Confirmed'
  return 'Leading'
}

/**
 * Можно ли поставить ставку.
 *
 * Флага в записи мало: он говорит «организатор разрешил», а не «торги идут». Аукцион
 * со статусом «Завершён» или с истёкшим временем окончания обязан отдавать
 * `can_set_bet = false`, иначе мок сам себе противоречит — интерфейс честно рисует
 * кнопку «Сделать ставку» рядом с надписью «Торги завершены».
 *
 * Та же функция сторожит `placeBet`: если проверка расходится с ответом, форма
 * открывается там, где мутация всё равно вернёт 422.
 */
export function canSetBetOf(record: AuctionRecord, now: Date = new Date()): boolean {
  if (!record.flags.canSetBet) return false
  if (record.status !== 'Auction') return false
  return Date.parse(record.stopTime) > now.getTime()
}

function pricePerKm(record: AuctionRecord): number {
  const currentNoVat = noVat(record.price.current)
  const distance = record.cargo.distanceKm
  // Формула из контракта: current_no_vat / distance, ноль при distance = 0.
  if (currentNoVat === null || distance === null || distance === 0) return 0
  return round2(currentNoVat / distance)
}

/**
 * Цена за км для отбора. Контракт кодирует «нет данных» нулём, а для фильтра по
 * диапазону ноль и отсутствие — разные вещи, поэтому здесь ноль становится `null`.
 */
export function pricePerKmOf(record: AuctionRecord): number | null {
  const value = pricePerKm(record)
  return value === 0 ? null : value
}

function loadingPoints(record: AuctionRecord) {
  return record.routes.filter((point) => point.op_type === 'Loading')
}

function unloadingPoints(record: AuctionRecord) {
  return record.routes.filter((point) => point.op_type === 'Unloading')
}

export function toListItem(record: AuctionRecord): ApiListItem {
  const own = ownActiveBet(record)
  const firstLoad = loadingPoints(record)[0]
  const lastUnload = unloadingPoints(record).at(-1)

  return {
    main: {
      id: record.id,
      cargo_num: record.cargoNum,
      // В списке у этого поля в контракте нет формата date-time — отдаём как есть.
      cargo_date: record.cargoDate,
      auc_type: record.aucType,
      order_uid: record.orderUid,
      created_at: record.createdAt,
      priority_sort: record.prioritySort,
      is_assembly: record.isAssembly,
      // Цена за км в списке лежит здесь, а в детальной — внутри trading.price.
      price_per_km: record.cargo.distanceKm === null ? null : pricePerKm(record),
    },
    organizer: {
      subscriber_id: record.organizer.subscriberId,
      organization_id: record.organizer.organizationId,
      organization_name: record.organizer.organizationName,
      organization_inn: record.organizer.organizationInn,
      organization_kpp: record.organizer.organizationKpp,
      is_hide_organization: record.flags.isHideOrganization,
    },
    route: {
      load: {
        city: firstLoad?.location?.city_name ?? '',
        address: record.flags.hidePointsAddressAndContacts
          ? ''
          : (firstLoad?.location?.loading_address ?? ''),
        date: firstLoad?.start_date ?? record.cargoDate,
        city_gc_id: firstLoad?.location?.city_gc_id ?? 0,
        points_count: loadingPoints(record).length,
      },
      unload: {
        city: lastUnload?.location?.city_name ?? '',
        address: record.flags.hidePointsAddressAndContacts
          ? ''
          : (lastUnload?.location?.loading_address ?? ''),
        date: lastUnload?.start_date ?? record.cargoDate,
        city_gc_id: lastUnload?.location?.city_gc_id ?? 0,
        points_count: unloadingPoints(record).length,
      },
    },
    cargo: {
      // Название, вес и объём есть только в списке — в AuctionShowCargo их нет.
      name: record.cargo.name,
      weight: record.cargo.weightTons,
      volume: record.cargo.volumeM3,
      body_type: record.cargo.bodyType,
      truck_count: record.cargo.truckCount,
      is_cargo: true,
      is_international: record.cargo.isInternational,
      containered: record.cargo.containered,
      incoterms: record.cargo.incoterms,
      conics: 0,
      belts: 0,
      adr: 0,
      coupling: false,
      air_pass: false,
      low_loader: false,
      additional_load: false,
      temp_from: record.cargo.tempFrom ?? 0,
      temp_to: record.cargo.tempTo ?? 0,
      loading_types: record.cargo.loadingTypes,
      docs: record.cargo.docs,
      car:
        record.cargo.car === null
          ? null
          : {
              type: record.cargo.car.type,
              weight: record.cargo.car.weight ?? 0,
              volume: record.cargo.car.volume ?? 0,
              width: 2.45,
              length: 13.6,
              height: 2.7,
            },
    },
    trading: {
      status: record.status,
      // В списке контракт объявляет узкий enum из шести значений. Мок отдаёт только
      // те статусы, которые в него входят, — расширять ответ за пределы контракта нельзя.
      status_mobile: narrowStatusMobile(tradingStatusOf(record)),
      start_time: record.startTime,
      stop_time: record.stopTime,
      bid_measurement_type: record.bidMeasurementType,
      can_set_bet: canSetBetOf(record),
      allow_counter_bets: record.flags.allowCounterBets,
      hide_points_address_and_contacts: record.flags.hidePointsAddressAndContacts,
      direction: record.direction,
      comment: record.comment,
      is_bidder: isBidderOf(record),
      is_available: record.flags.isAvailable,
      is_accredited: record.flags.isAccredited,
      is_favorite: record.flags.isFavorite,
      // `oneOf + nullable`: у части аукционов данных торгов нет вовсе — это отдельное
      // состояние карточки, «неизвестно», и оно не то же самое, что «ставки нет».
      price:
        record.price.current === null
          ? null
          : {
              start: record.price.start ?? 0,
              current: record.price.current,
              current_no_vat: noVat(record.price.current) ?? 0,
            },
      /*
       * `null` только вместе с отсутствующей ценой: у аукциона нет блока торгов
       * целиком. Раньше `null` уходил всегда, когда своей ставки нет, и клиент —
       * правильно трактующий `null` как «сервис не сообщил» — вешал «Ставка
       * неизвестна» почти на каждую карточку. Хуже того, детальная на тот же
       * аукцион отвечала `your: { bet: false }` и писала «Вы ещё не делали ставок»:
       * два экрана противоречили друг другу на одних и тех же данных.
       */
      your:
        record.price.current === null
          ? null
          : { bet: own !== null, last_bet: own === null ? null : noVat(own.priceWithVat) },
      red_bet_with_vat: false,
      red_bet_no_vat: false,
      // В `last_bet` уходит сумма без НДС, значит флаг обязан говорить именно это:
      // иначе интерфейс подпишет цену не той базой, опираясь на поле контракта.
      // Когда своей ставки нет, описывать нечего — поле не отправляется вовсе
      // (в списке контракт объявляет его необязательным, но не nullable).
      ...(own === null ? {} : { is_last_bet_with_vat: false }),
    },
    payment: {
      form: record.payment.form,
      currency_code: CURRENCY_CODE,
      consignor: record.payment.consignor,
      consignee: record.payment.consignee,
    },
  }
}

/**
 * Инлайновый enum `status_mobile` в схеме списка содержит шесть значений из девяти.
 * Мок обязан оставаться внутри контракта, поэтому недостающие сводятся к ближайшему
 * допустимому, а не отдаются как есть.
 */
function narrowStatusMobile(
  status: TradingStatus,
): 'NotParticipating' | 'Leading' | 'Losing' | 'Winner' | 'Confirmed' | 'Unknown' {
  switch (status) {
    case 'NotParticipating':
    case 'Leading':
    case 'Losing':
    case 'Winner':
    case 'Confirmed':
    case 'Unknown':
      return status
    case 'OnPending':
    case 'ChoosingWinner':
      return 'Leading'
    case 'Accepted':
      return 'Confirmed'
  }
}

export function toDetail(record: AuctionRecord): ApiDetail {
  const own = ownActiveBet(record)
  const available = availablePriceOf(record)

  return {
    main: {
      id: record.id,
      cargo_num: record.cargoNum,
      cargo_date: record.cargoDate,
      order_uid: record.orderUid,
      auc_type: record.aucType,
      created_at: record.createdAt,
    },
    organizer: {
      subscriber_id: record.organizer.subscriberId,
      subscriber_code: record.organizer.subscriberCode,
      infobase_code: record.organizer.infobaseCode,
      organization_name: record.organizer.organizationName,
      organization_inn: record.organizer.organizationInn,
      organization_kpp: record.organizer.organizationKpp,
      organization_id: record.organizer.organizationId,
    },
    // Контакты скрываются тем же флагом, что и адреса точек: отдельного флага контракт
    // не даёт, а отдавать их при `hide_points_address_and_contacts` было бы утечкой.
    contacts: record.flags.hidePointsAddressAndContacts ? [] : record.contacts,
    cargo: {
      // Цена груза строкой; скрывается флагом no_view_cargo_price.
      price: record.flags.noViewCargoPrice ? '0' : String(record.cargo.priceRub),
      currency: 643,
      is_international: record.cargo.isInternational,
      distance: record.cargo.distanceKm,
      truck_count: record.cargo.truckCount,
      body_type: record.cargo.bodyType,
      temp_from: record.cargo.tempFrom,
      temp_to: record.cargo.tempTo,
      conics: null,
      belts: null,
      adr: null,
      coupling: null,
      air_pass: null,
      low_loader: null,
      additional_load: null,
      containered: record.cargo.containered,
      container_type: record.cargo.containerType,
      container_size: record.cargo.containerSize,
      loading_types: record.cargo.loadingTypes,
      docs: record.cargo.docs,
      car:
        record.cargo.car === null
          ? null
          : {
              type: record.cargo.car.type,
              weight: record.cargo.car.weight,
              volume: record.cargo.car.volume,
              width: 2.45,
              length: 13.6,
              height: 2.7,
            },
    },
    trading: {
      status: record.status,
      // В детальной enum полный — сужать не нужно.
      status_mobile: tradingStatusOf(record),
      start_time: record.startTime,
      stop_time: record.stopTime,
      bid_measurement_type: record.bidMeasurementType ?? 'Unknown',
      can_set_bet: canSetBetOf(record),
      allow_counter_bets: record.flags.allowCounterBets,
      hide_bets_history: record.flags.hideBetsHistory,
      hide_places: record.flags.hidePlaces,
      no_view_cargo_price: record.flags.noViewCargoPrice,
      hide_points_address_and_contacts: record.flags.hidePointsAddressAndContacts,
      is_bidder: isBidderOf(record),
      is_favorite: record.flags.isFavorite,
      // `last_bet` ниже отдаётся без НДС, `last_bet_with_vat` — с ним. Флаг описывает
      // именно первое поле; `null`, когда своей ставки нет и описывать нечего.
      is_last_bet_with_vat: own === null ? null : false,
      red_bet_with_vat: false,
      red_bet_no_vat: false,
      send_deal_before_load: record.flags.sendDealBeforeLoad,
      chat_id: null,
      price: {
        start: record.price.start,
        start_no_vat: noVat(record.price.start),
        current: record.price.current,
        current_no_vat: noVat(record.price.current),
        available,
        available_no_vat: noVat(available),
        min: record.price.min,
        min_no_vat: noVat(record.price.min),
        max: record.price.max,
        max_no_vat: noVat(record.price.max),
        step: record.price.step,
        step_no_vat: noVat(record.price.step),
        price_per_km: pricePerKm(record),
      },
      your: {
        bet: own !== null,
        last_bet: own === null ? null : noVat(own.priceWithVat),
        last_bet_with_vat: own?.priceWithVat ?? null,
        win: own !== null && placeOf(record, own) === 1 && isWinnerDecided(record),
      },
      settings: {
        prolong_after_bet: record.settings.prolongAfterBet,
        winner_confirm: record.settings.winnerConfirm,
        winner_counter_mode: record.settings.winnerCounterMode,
        transmission_time_in: record.settings.transmissionTimeIn,
        coefficient: record.settings.coefficient,
      },
    },
    payment: {
      condition: record.payment.condition,
      condition_predefined: record.payment.conditionPredefined,
      form: record.payment.form,
      delay: record.payment.delay,
      delay_type: record.payment.delayType,
      currency_code: CURRENCY_CODE,
      prepay: record.payment.prepay,
    },
    assembly: { num: record.assembly.num, date: record.assembly.date },
    routes: record.flags.hidePointsAddressAndContacts
      ? record.routes.map(stripPointContacts)
      : record.routes,
    admitted_organizations: record.admittedOrganizations,
    // То же поле, что и в trading. Контракт объявляет его дважды; мок отдаёт согласованно,
    // но клиент всё равно обязан выдержать вариант, когда значения разойдутся.
    hide_bets_history: record.flags.hideBetsHistory,
  }
}

/**
 * Скрытие адресов и контактов точек по флагу `hide_points_address_and_contacts`.
 *
 * Поле `location` присваивается отдельной строкой, а не через `location: ...` в литерале:
 * если у точки его не было, оно не должно появиться со значением `undefined` — в JSON
 * это разные вещи, и мок обязан отдавать ровно то, что описывает контракт.
 */
function stripPointContacts(point: ApiRoutePoint): ApiRoutePoint {
  const stripped: ApiRoutePoint = { ...point, contact: { name: '', phone: '' } }

  if (point.location !== undefined) {
    stripped.location = { ...point.location, loading_address: '' }
  }

  return stripped
}

export function toBetItems(record: AuctionRecord, includeAll: boolean): ApiBetItem[] {
  const source = includeAll ? record.bets : activeBets(record)

  return source.map((bet) => ({
    id: bet.id,
    created_at: bet.createdAt,
    auction_id: record.id,
    subscriber_id: bet.participant.subscriberId,
    contact_name: bet.participant.contactName,
    // Контракт документирует пустую строку как «не задан» — воспроизводим буквально.
    contact_phone: record.flags.hidePointsAddressAndContacts ? '' : bet.participant.contactPhone,
    price_with_vat: bet.priceWithVat,
    price_no_vat: noVat(bet.priceWithVat) ?? 0,
    organization_id: bet.participant.organizationId,
    organization_inn: bet.participant.organizationInn,
    organization_name: bet.participant.organizationName,
    transporter_comment: bet.transporterComment,
    is_rejected: bet.isRejected,
    is_counter: bet.isCounter,
    // Место скрывается флагом hide_places — тогда null, как допускает контракт.
    place: record.flags.hidePlaces ? null : placeOf(record, bet),
    is_win: !bet.isRejected && placeOf(record, bet) === 1 && isWinnerDecided(record),
    run_number: bet.runNumber,
    cancel_reason: bet.cancelReason,
    price_info: {
      price_with_vat: bet.priceWithVat,
      price_no_vat: noVat(bet.priceWithVat),
      payment_type: bet.paymentType,
      vat_rate: bet.vatRate,
    },
  }))
}

/** Число участников: задание требует его показать, а в `BetListResponse` поля нет. */
export function participantsCount(record: AuctionRecord): number {
  return new Set(activeBets(record).map((bet) => bet.participant.organizationId)).size
}
