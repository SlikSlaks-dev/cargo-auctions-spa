import { CITIES, type City } from '@/shared/config/cities'
import type { AuctionStatus, AuctionType } from '@/shared/contract/enums'

import { CURRENT_USER, SEED, VAT_RATE } from '../config'
import { createRandom, type Random } from '../lib/random'

import type { ApiRoutePoint, AuctionRecord, BetRecord, Participant } from './model'

/**
 * Генерация набора данных.
 *
 * Сид фиксирован, поэтому набор одинаков при каждом запуске — иначе описанные в README
 * сценарии не воспроизводятся у проверяющего. Абсолютные даты, наоборот, считаются
 * от момента загрузки: аукцион с торгами, закончившимися в прошлом году, бесполезен.
 *
 * Первые пятнадцать аукционов — не случайные. Каждый закрывает конкретное состояние
 * интерфейса или ловушку контракта, а их `order_uid` предсказуемы и вынесены в README,
 * чтобы можно было открыть нужный случай по ссылке. Остальные добираются генератором
 * для пагинации и фильтров.
 */

/** Предсказуемые идентификаторы сценарных аукционов. */
export function scenarioUuid(index: number): string {
  return `00000000-0000-4000-8000-${String(index).padStart(12, '0')}`
}

export const SCENARIO = {
  upUserLeading: scenarioUuid(1),
  downUserLosing: scenarioUuid(2),
  fixPriceNoBets: scenarioUuid(3),
  requestWithoutPrice: scenarioUuid(4),
  betsForbidden: scenarioUuid(5),
  betsHistoryHidden: scenarioUuid(6),
  cargoPriceHidden: scenarioUuid(7),
  contactsHidden: scenarioUuid(8),
  placesHidden: scenarioUuid(9),
  zeroDistance: scenarioUuid(10),
  unknownEnums: scenarioUuid(11),
  withRejectedBets: scenarioUuid(12),
  finishedUserWon: scenarioUuid(13),
  alwaysNotFound: scenarioUuid(14),
  alwaysUnavailable: scenarioUuid(15),
  alwaysUnauthorized: scenarioUuid(64),
  placesHiddenWinnerDecided: scenarioUuid(65),
} as const

const OTHER_PARTICIPANTS: readonly Participant[] = [
  {
    subscriberId: 7001,
    organizationId: 7101,
    organizationInn: '7712345678',
    organizationName: 'ООО «ТрансЛайн»',
    contactName: 'Кузнецов П. И.',
    contactPhone: '+7 903 111-22-33',
  },
  {
    subscriberId: 7002,
    organizationId: 7102,
    organizationInn: '5023456789',
    organizationName: 'АО «Северный Путь»',
    contactName: 'Морозова Е. С.',
    contactPhone: '+7 921 444-55-66',
  },
  {
    subscriberId: 7003,
    organizationId: 7103,
    organizationInn: '1634567890',
    organizationName: 'ИП Гарипов Р. Р.',
    contactName: 'Гарипов Р. Р.',
    contactPhone: '+7 987 777-88-99',
  },
]

const CARGO_NAMES = [
  'Комплектующие для станков',
  'Бытовая техника',
  'Стройматериалы',
  'Продукты питания',
  'Химическая продукция',
  'Мебель в коробках',
  'Автозапчасти',
]

const BODY_TYPES = ['тентованный', 'фургон', 'реф', 'изотерм', 'открытая площадка']

const ORGANIZERS = [
  { name: 'ООО «Мега Ритейл»', inn: '7701000001', kpp: '770101001', code: 'MEGA' },
  { name: 'АО «Промснаб»', inn: '7702000002', kpp: '770201001', code: 'PROM' },
  { name: 'ООО «Агрохолдинг Юг»', inn: '2303000003', kpp: '230301001', code: 'AGRO' },
]

function hoursFrom(base: Date, hours: number): string {
  return new Date(base.getTime() + hours * 3_600_000).toISOString()
}

/** Строковое представление с тремя знаками — так контракт описывает вес и объём точки. */
function decimalString(value: number): string {
  return value.toFixed(3)
}

function buildRoutePoint(options: {
  rowNum: number
  opType: 'Loading' | 'Unloading'
  city: City
  date: string
  cargoName: string
  weightTons: number
  volumeM3: number
}): ApiRoutePoint {
  return {
    row_num: options.rowNum,
    op_type: options.opType,
    start_date: options.date,
    end_date: hoursFrom(new Date(options.date), 4),
    comment: null,
    contractor: options.opType === 'Loading' ? 'Склад отправителя' : 'Склад получателя',
    contractor_inn: '7700000000',
    location: {
      city_name: options.city.name,
      city_full_name: options.city.fullName,
      city_gc_id: options.city.gcId,
      loading_address: `ул. Логистическая, ${options.rowNum * 7}`,
      lon: options.city.lon,
      lat: options.city.lat,
    },
    cargo: {
      name: options.cargoName,
      package_name: 'Паллеты',
      weight: decimalString(options.weightTons),
      volume: decimalString(options.volumeM3),
      length: decimalString(1.2),
      width: decimalString(0.8),
      height: decimalString(1.5),
      oversized: false,
      package_amount: Math.max(1, Math.round(options.volumeM3 / 2)),
    },
    contact: { name: 'Диспетчер', phone: '+7 495 000-00-00' },
  }
}

function buildBet(options: {
  id: number
  participant: Participant
  priceWithVat: number
  createdAt: string
  isRejected?: boolean
  cancelReason?: string
}): BetRecord {
  return {
    id: options.id,
    createdAt: options.createdAt,
    participant: options.participant,
    priceWithVat: options.priceWithVat,
    isRejected: options.isRejected ?? false,
    isCounter: false,
    // Контракт документирует пустую строку как «не отменена».
    cancelReason: options.cancelReason ?? '',
    transporterComment: null,
    // «0 если не задан» — тоже буквально из контракта.
    runNumber: 0,
    vatRate: String(VAT_RATE * 100),
    paymentType: 'Безналичный',
  }
}

type AuctionOverrides = Partial<Omit<AuctionRecord, 'flags' | 'price' | 'cargo'>> & {
  flags?: Partial<AuctionRecord['flags']>
  price?: Partial<AuctionRecord['price']>
  cargo?: Partial<AuctionRecord['cargo']>
}

/**
 * Согласование времени торгов со статусом.
 *
 * Время и статус выбираются независимо — случайно и через `overrides`, — и без этой
 * правки набор получается противоречивым: аукцион со статусом «Идут торги», у которого
 * время окончания уже прошло. Такие записи ломают не вид, а смысл: `can_set_bet`
 * считается от статуса и времени, и проверяющий видит кнопку «Сделать ставку» рядом
 * с надписью «Торги завершены».
 *
 * Правило простое: «Идут торги» — начались в прошлом, кончаются в будущем;
 * «Планирование» — ещё не начались; всё остальное уже закончилось. Явно заданные
 * в сценарии времена не трогаются: сценарий знает, что делает.
 */
function alignTimesToStatus(
  record: AuctionRecord,
  random: Random,
  now: Date,
  overrides: AuctionOverrides,
): AuctionRecord {
  if (overrides.startTime !== undefined || overrides.stopTime !== undefined) return record

  if (record.status === 'Auction') {
    return {
      ...record,
      startTime: hoursFrom(now, -random.int(1, 48)),
      stopTime: hoursFrom(now, random.int(1, 72)),
    }
  }

  if (record.status === 'Planning') {
    const startOffset = random.int(2, 24)
    return {
      ...record,
      startTime: hoursFrom(now, startOffset),
      stopTime: hoursFrom(now, startOffset + random.int(6, 72)),
    }
  }

  const stopOffset = -random.int(1, 72)
  return {
    ...record,
    startTime: hoursFrom(now, stopOffset - random.int(6, 72)),
    stopTime: hoursFrom(now, stopOffset),
  }
}

function makeAuction(
  random: Random,
  now: Date,
  index: number,
  overrides: AuctionOverrides = {},
): AuctionRecord {
  const loadCity = random.pick(CITIES)
  const unloadCity = random.pick(CITIES.filter((city) => city.gcId !== loadCity.gcId))
  const cargoName = random.pick(CARGO_NAMES)
  const weightTons = random.float(3, 22, 1)
  const volumeM3 = random.float(10, 86, 1)
  const organizer = random.pick(ORGANIZERS)

  const startOffsetHours = random.int(-48, 12)
  const cargoDate = hoursFrom(now, startOffsetHours + random.int(24, 96))
  const startTime = hoursFrom(now, startOffsetHours)
  const stopTime = hoursFrom(now, startOffsetHours + random.int(6, 72))

  const startPrice = random.int(40, 220) * 1_000
  const step = random.pick([500, 1_000, 2_500])

  const routes: ApiRoutePoint[] = [
    buildRoutePoint({
      rowNum: 1,
      opType: 'Loading',
      city: loadCity,
      date: cargoDate,
      cargoName,
      weightTons,
      volumeM3,
    }),
    buildRoutePoint({
      rowNum: 2,
      opType: 'Unloading',
      city: unloadCity,
      date: hoursFrom(new Date(cargoDate), random.int(12, 60)),
      cargoName,
      weightTons,
      volumeM3,
    }),
  ]

  const base: AuctionRecord = {
    id: 1_000 + index,
    orderUid: scenarioUuid(index),
    cargoNum: `ЗАЯВ-${1_000 + index}`,
    aucType: random.pick(['Request', 'Up', 'Down', 'FixPrice'] satisfies AuctionType[]),
    status: random.pick([
      'Auction',
      'Auction',
      'Auction',
      'Planning',
      'DeterminateWinner',
      'Finished',
    ] satisfies AuctionStatus[]),

    createdAt: hoursFrom(now, -random.int(24, 240)),
    cargoDate,
    startTime,
    stopTime,

    flags: {
      canSetBet: true,
      allowCounterBets: random.chance(0.3),
      hideBetsHistory: false,
      hidePlaces: false,
      noViewCargoPrice: false,
      hidePointsAddressAndContacts: false,
      isHideOrganization: false,
      isAvailable: true,
      isAccredited: random.chance(0.8),
      isFavorite: random.chance(0.2),
      sendDealBeforeLoad: random.chance(0.5),
    },

    price: {
      start: startPrice,
      current: startPrice,
      min: Math.round(startPrice * 0.6),
      max: Math.round(startPrice * 1.6),
      step,
    },
    bidMeasurementType: random.pick(['PerRoute', 'PerRoute', 'PerKm']),

    organizer: {
      subscriberId: 5000 + index,
      subscriberCode: organizer.code,
      infobaseCode: `IB-${organizer.code}`,
      organizationId: 6000 + index,
      organizationName: organizer.name,
      organizationInn: organizer.inn,
      organizationKpp: organizer.kpp,
    },

    contacts: [
      {
        name: 'Логист заказчика',
        phone: '+7 495 111-00-00',
        work_phone: '+7 495 111-00-01',
        uid: `contact-${index}`,
        email: 'logist@example.com',
      },
    ],

    cargo: {
      name: cargoName,
      weightTons,
      volumeM3,
      bodyType: random.pick(BODY_TYPES),
      truckCount: random.int(1, 3),
      priceRub: random.int(200, 3_000) * 1_000,
      distanceKm: random.int(180, 4_200),
      isInternational: random.chance(0.15),
      containered: random.chance(0.2),
      containerType: null,
      containerSize: null,
      incoterms: 'DAP',
      tempFrom: null,
      tempTo: null,
      loadingTypes: {
        side: random.chance(0.7),
        top: random.chance(0.4),
        rear: true,
        full: random.chance(0.3),
      },
      docs: {
        tir: random.chance(0.2),
        cmr: random.chance(0.4),
        t1: random.chance(0.1),
        med: random.chance(0.15),
      },
      car: random.chance(0.6) ? { type: 'Тягач с полуприцепом', weight: 20, volume: 82 } : null,
    },

    payment: {
      form: 'Безналичный',
      condition: 'Оплата по факту выгрузки',
      conditionPredefined: 'Стандартные условия',
      delay: random.pick([null, 14, 30, 45]),
      delayType: 'CalendarDays',
      prepay: null,
      consignor: 'ООО «Отправитель»',
      consignee: 'ООО «Получатель»',
    },

    routes,
    admittedOrganizations: [
      {
        id: 6000 + index,
        inn: organizer.inn,
        is_main: true,
        name: organizer.name,
        full_name: `${organizer.name}, ИНН ${organizer.inn}`,
        site: null,
        subscriber_id: 5000 + index,
        subscriber_code: organizer.code,
        subscriber_role: 'Заказчик',
        infobase_code: `IB-${organizer.code}`,
        infobase_address: null,
        nalog_key: null,
        hide_me: false,
        current_vat_rate: String(VAT_RATE * 100),
      },
    ],
    assembly: { num: null, date: null },
    isAssembly: false,
    prioritySort: random.int(1, 100),
    direction: `${loadCity.name} → ${unloadCity.name}`,
    comment: '',

    settings: {
      prolongAfterBet: random.pick([null, 5, 10]),
      winnerConfirm: random.pick([null, 1]),
      winnerCounterMode: null,
      transmissionTimeIn: random.pick([null, 12, 24]),
      coefficient: random.pick([null, 10]),
    },

    bets: [],
    failure: null,
  }

  const merged: AuctionRecord = {
    ...base,
    ...overrides,
    flags: { ...base.flags, ...overrides.flags },
    price: { ...base.price, ...overrides.price },
    cargo: { ...base.cargo, ...overrides.cargo },
  }

  return alignTimesToStatus(merged, random, now, overrides)
}

/** Добавляет ставки так, чтобы текущая цена соответствовала лучшей из них. */
function withBets(record: AuctionRecord, bets: BetRecord[]): AuctionRecord {
  const active = bets.filter((bet) => !bet.isRejected)
  if (active.length === 0) return { ...record, bets }

  const best =
    record.aucType === 'Up'
      ? Math.max(...active.map((bet) => bet.priceWithVat))
      : Math.min(...active.map((bet) => bet.priceWithVat))

  return { ...record, bets, price: { ...record.price, current: best } }
}

export function buildAuctions(now: Date): AuctionRecord[] {
  const random = createRandom(SEED)
  const auctions: AuctionRecord[] = []

  const [rival1, rival2, rival3] = OTHER_PARTICIPANTS
  if (rival1 === undefined || rival2 === undefined || rival3 === undefined) {
    throw new Error('Список участников должен содержать минимум три записи')
  }

  // 1. Повышение, торги идут, пользователь лидирует.
  auctions.push(
    withBets(
      makeAuction(random, now, 1, {
        aucType: 'Up',
        status: 'Auction',
        cargoNum: 'ЗАЯВ-1001',
        price: { start: 80_000, current: 80_000, min: 80_000, max: 200_000, step: 1_000 },
      }),
      [
        buildBet({
          id: 1,
          participant: rival1,
          priceWithVat: 82_000,
          createdAt: hoursFrom(now, -3),
        }),
        buildBet({
          id: 2,
          participant: CURRENT_USER_PARTICIPANT,
          priceWithVat: 85_000,
          createdAt: hoursFrom(now, -1),
        }),
      ],
    ),
  )

  // 2. Понижение, пользователя перебили — состояние Losing.
  auctions.push(
    withBets(
      makeAuction(random, now, 2, {
        aucType: 'Down',
        status: 'Auction',
        price: { start: 150_000, current: 150_000, min: 90_000, max: 150_000, step: 2_500 },
      }),
      [
        buildBet({
          id: 3,
          participant: CURRENT_USER_PARTICIPANT,
          priceWithVat: 140_000,
          createdAt: hoursFrom(now, -5),
        }),
        buildBet({
          id: 4,
          participant: rival2,
          priceWithVat: 135_000,
          createdAt: hoursFrom(now, -2),
        }),
      ],
    ),
  )

  // 3. Фиксированная цена, ставок нет — empty state истории.
  auctions.push(
    makeAuction(random, now, 3, {
      aucType: 'FixPrice',
      status: 'Auction',
      price: { start: 120_000, current: 120_000, min: 120_000, max: 120_000, step: null },
    }),
  )

  // 4. Заявочный без цены вообще: в списке trading.price и trading.your равны null.
  auctions.push(
    makeAuction(random, now, 4, {
      aucType: 'Request',
      status: 'Planning',
      price: { start: null, current: null, min: null, max: null, step: null },
    }),
  )

  // 5. Ставки запрещены — primary action в disabled-состоянии.
  auctions.push(
    makeAuction(random, now, 5, {
      status: 'Stopped',
      flags: { canSetBet: false, isAvailable: false },
    }),
  )

  // 6. История ставок скрыта.
  auctions.push(
    withBets(makeAuction(random, now, 6, { flags: { hideBetsHistory: true } }), [
      buildBet({ id: 5, participant: rival1, priceWithVat: 99_000, createdAt: hoursFrom(now, -6) }),
    ]),
  )

  // 7. Цена груза скрыта.
  auctions.push(makeAuction(random, now, 7, { flags: { noViewCargoPrice: true } }))

  // 8. Адреса точек и контакты скрыты.
  auctions.push(
    withBets(makeAuction(random, now, 8, { flags: { hidePointsAddressAndContacts: true } }), [
      buildBet({
        id: 6,
        participant: rival3,
        priceWithVat: 104_000,
        createdAt: hoursFrom(now, -4),
      }),
    ]),
  )

  // 9. Места в рейтинге скрыты — place приходит null при наличии ставок.
  auctions.push(
    withBets(makeAuction(random, now, 9, { flags: { hidePlaces: true } }), [
      buildBet({
        id: 7,
        participant: rival1,
        priceWithVat: 111_000,
        createdAt: hoursFrom(now, -7),
      }),
      buildBet({
        id: 8,
        participant: rival2,
        priceWithVat: 109_000,
        createdAt: hoursFrom(now, -6),
      }),
    ]),
  )

  // 10. distance = 0 — цена за км обязана быть нулём, а не делением на ноль.
  auctions.push(makeAuction(random, now, 10, { cargo: { distanceKm: 0 } }))

  // 11. Неизвестные значения enum-ов: проверка фолбэков разбора.
  auctions.push(
    makeAuction(random, now, 11, {
      aucType: 'Unknown',
      status: 'Unknown',
      bidMeasurementType: null,
    }),
  )

  // 12. Отменённые ставки — видны только при ?all=true.
  auctions.push(
    withBets(makeAuction(random, now, 12, { status: 'Auction', aucType: 'Down' }), [
      buildBet({
        id: 9,
        participant: rival1,
        priceWithVat: 128_000,
        createdAt: hoursFrom(now, -8),
      }),
      buildBet({
        id: 10,
        participant: rival2,
        priceWithVat: 120_000,
        createdAt: hoursFrom(now, -7),
        isRejected: true,
        cancelReason: 'Отозвана перевозчиком',
      }),
      buildBet({
        id: 11,
        participant: rival3,
        priceWithVat: 118_000,
        createdAt: hoursFrom(now, -6),
        isRejected: true,
        cancelReason: 'Отклонена организатором: нет аккредитации',
      }),
    ]),
  )

  // 13. Завершённый аукцион, победитель — пользователь.
  auctions.push(
    withBets(
      makeAuction(random, now, 13, {
        aucType: 'Down',
        status: 'Finished',
        flags: { canSetBet: false },
      }),
      [
        buildBet({
          id: 12,
          participant: CURRENT_USER_PARTICIPANT,
          priceWithVat: 95_000,
          createdAt: hoursFrom(now, -30),
        }),
        buildBet({
          id: 13,
          participant: rival1,
          priceWithVat: 99_000,
          createdAt: hoursFrom(now, -32),
        }),
      ],
    ),
  )

  // 14 и 15. Демонстрация состояний ошибок на предсказуемых адресах.
  auctions.push(makeAuction(random, now, 14, { failure: 'not-found' }))
  auctions.push(makeAuction(random, now, 15, { failure: 'unavailable' }))

  // 64. Недействительный токен. Контракт объявляет 401 у всех эндпоинтов, хотя
  // `securitySchemes` в схеме нет; без такого сценария состояние «требуется вход»
  // невозможно ни увидеть, ни проверить.
  auctions.push(makeAuction(random, now, 64, { failure: 'unauthorized' }))

  // Наполнение для пагинации и фильтров.
  for (let index = 16; index <= 63; index += 1) {
    const record = makeAuction(random, now, index)
    const betCount = random.int(0, 3)
    const bets: BetRecord[] = []

    for (let betIndex = 0; betIndex < betCount; betIndex += 1) {
      const participant = random.pick([...OTHER_PARTICIPANTS, CURRENT_USER_PARTICIPANT])
      const base = record.price.start ?? 100_000
      const delta = random.int(1, 6) * (record.price.step ?? 1_000)
      bets.push(
        buildBet({
          id: 100 + index * 10 + betIndex,
          participant,
          priceWithVat: record.aucType === 'Up' ? base + delta : Math.max(1_000, base - delta),
          createdAt: hoursFrom(now, -random.int(1, 40)),
        }),
      )
    }

    auctions.push(withBets(record, bets))
  }

  /*
   * 65. Скрытые места и уже определённый победитель одновременно.
   *
   * Комбинация нужна отдельным случаем: признак победителя и место в рейтинге —
   * два независимых требования задания, и пока такого аукциона в наборе не было,
   * проверить их независимость было нечем. Именно на нём видно, что «Победитель»
   * остаётся виден, когда колонки «Место» нет.
   *
   * Добавлен после цикла наполнения, чтобы не сдвигать последовательность генератора
   * и оставить все предыдущие записи ровно такими же.
   */
  auctions.push(
    withBets(
      makeAuction(random, now, 65, {
        aucType: 'Up',
        status: 'DeterminateWinner',
        flags: { hidePlaces: true, canSetBet: false },
      }),
      [
        buildBet({
          id: 14,
          participant: CURRENT_USER_PARTICIPANT,
          priceWithVat: 118_000,
          createdAt: hoursFrom(now, -9),
        }),
        buildBet({
          id: 15,
          participant: rival2,
          priceWithVat: 112_000,
          createdAt: hoursFrom(now, -11),
        }),
      ],
    ),
  )

  return auctions
}

/** Текущий пользователь в форме участника ставок. */
export const CURRENT_USER_PARTICIPANT: Participant = {
  subscriberId: CURRENT_USER.subscriberId,
  organizationId: CURRENT_USER.organizationId,
  organizationInn: CURRENT_USER.organizationInn,
  organizationName: CURRENT_USER.organizationName,
  contactName: CURRENT_USER.contactName,
  contactPhone: CURRENT_USER.contactPhone,
}
