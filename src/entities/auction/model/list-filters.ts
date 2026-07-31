import { z } from 'zod'

import { CITIES } from '@/shared/config/cities'
import {
  AUCTION_STATUSES,
  AUCTION_STATUS_CODE,
  type AuctionStatus,
  type AuctionTypeFilter,
  type TradingStatusFilter,
} from '@/shared/contract/enums'
import type { Equal, Expect } from '@/shared/lib/type-assert'

/**
 * Фильтры списка аукционов: набор значений и их разбор из адреса.
 *
 * Живёт в слое сущности, а не на странице, потому что читают его трое: страница
 * (кладёт в адрес), панель фильтров (рисует форму) и билдер запроса (превращает
 * в тело `POST /auctions/list`). Схема search-параметров страницы этот набор
 * расширяет пагинацией — обратной зависимости нет.
 *
 * **Имена полей — не имена контракта.** В контракте фильтр статуса аукциона
 * называется `statuses`, а статуса пользователя — `status`; спутать их проще, чем
 * заметить. В адресе поэтому стоят `auction_status` и `my_status`, а перевод в имена
 * контракта делает билдер запроса — в одном месте и под тестом.
 */

export type AuctionListFilters = {
  /** Номер заявки, поиск по вхождению. */
  cargo_num?: string
  /** Тип аукциона. `Unknown` контракт в фильтре не принимает. */
  auc_type?: AuctionTypeFilter[]
  /** Статус **аукциона**. В запрос уйдёт числами в поле `statuses`. */
  auction_status?: AuctionStatus[]
  /** Торговый статус **пользователя**. В запрос уйдёт строками в поле `status`. */
  my_status?: TradingStatusFilter[]
  /** Название города из справочника; идентификатор билдер подставит сам. */
  load_city?: string
  unload_city?: string
  /** Дата погрузки, `YYYY-MM-DD`: в адресе календарная дата, в запросе — момент времени. */
  load_date_from?: string
  load_date_to?: string
  /** Доступен для ставки. */
  is_available?: boolean
  /** Пользователь участвует в торгах. */
  is_bidder?: boolean
  /** Текущая цена, границы включительно. */
  price_from?: number
  price_to?: number
}

/** Значения, предлагаемые в форме. Порядок значим — в этом порядке рисуются переключатели. */
export const FILTER_AUCTION_TYPES = ['Request', 'Up', 'Down', 'FixPrice'] as const
export type _FilterTypesMatchContract = Expect<
  Equal<(typeof FILTER_AUCTION_TYPES)[number], AuctionTypeFilter>
>

/**
 * Статусы аукциона, у которых в схеме есть числовой код: без кода фильтр отправить
 * нечем. Отпадает единственное значение — `Unknown`.
 */
export const FILTER_AUCTION_STATUSES = AUCTION_STATUSES.filter(
  (status) => AUCTION_STATUS_CODE[status] !== null,
)

/**
 * Торговые статусы пользователя. Из девяти значений enum'а показываются пять: только
 * они описаны в самом контракте, остальные четыре встречаются в перечислении, но нигде
 * не объяснены, и предлагать пользователю фильтр по значению с выдуманной подписью
 * хуже, чем не предлагать его вовсе. Фильтр строковый, так что при необходимости
 * остальные добавляются одной строкой.
 */
export const FILTER_TRADING_STATUSES = [
  'NotParticipating',
  'Leading',
  'Losing',
  'Winner',
  'Confirmed',
] as const satisfies readonly TradingStatusFilter[]

const CITY_NAMES = new Set(CITIES.map((city) => city.name))

/** Ограничение длины строкового ввода: адрес приходит извне и может быть любой длины. */
const MAX_TEXT_LENGTH = 64

const ISO_DAY = /^\d{4}-\d{2}-\d{2}$/

/**
 * Разбор одного значения адреса.
 *
 * Все поля построены одинаково: `z.unknown()` на входе и ручное приведение внутри.
 * Это сознательный отказ от `z.coerce` и `z.enum` с `.catch()`: `.catch()` на массиве
 * отбрасывает **весь** массив, стоит одному элементу оказаться незнакомым, — и ссылка
 * с одним устаревшим статусом молча теряла бы остальные. Требование задания —
 * «безопасные fallback-значения», то есть непонятое значение выбрасывается, а понятое
 * остаётся. Ни одна из функций ниже не выбрасывает исключений.
 */
function param<T>(read: (raw: unknown) => T | undefined) {
  return z
    .unknown()
    .transform((raw) => read(raw))
    .optional()
}

function readText(raw: unknown): string | undefined {
  if (typeof raw !== 'string') return undefined
  const value = raw.trim()
  return value.length > 0 && value.length <= MAX_TEXT_LENGTH ? value : undefined
}

/**
 * Значение перечисления. Одиночное значение принимается наравне с массивом: роутер
 * сериализует массивы в JSON, но адрес мог быть набран руками.
 */
function readEnumList<T extends string>(allowed: ReadonlySet<string>) {
  return (raw: unknown): T[] | undefined => {
    const list: unknown[] = Array.isArray(raw) ? Array.from<unknown>(raw) : [raw]
    const kept = list.filter((value): value is T => typeof value === 'string' && allowed.has(value))
    const unique = [...new Set(kept)]
    return unique.length > 0 ? unique : undefined
  }
}

function readCity(raw: unknown): string | undefined {
  const value = readText(raw)
  // Города приходят из справочника, а не из свободного ввода: незнакомое название
  // дало бы пустой список, неотличимый от поломки. Лучше показать всё.
  return value !== undefined && CITY_NAMES.has(value) ? value : undefined
}

function readDay(raw: unknown): string | undefined {
  if (typeof raw !== 'string' || !ISO_DAY.test(raw)) return undefined
  // Регулярное выражение пропускает 2026-02-31: проверяем, что дата существует
  // и не «переехала» на следующий месяц при нормализации.
  const parsed = new Date(`${raw}T00:00:00Z`)
  if (Number.isNaN(parsed.getTime())) return undefined
  return parsed.toISOString().slice(0, 10) === raw ? raw : undefined
}

function readFlag(raw: unknown): boolean | undefined {
  if (typeof raw === 'boolean') return raw
  if (raw === 'true') return true
  if (raw === 'false') return false
  return undefined
}

function readMoney(raw: unknown): number | undefined {
  if (typeof raw === 'number') return Number.isFinite(raw) && raw >= 0 ? raw : undefined
  if (typeof raw !== 'string') return undefined

  // Пустую строку приводить числом нельзя: `Number('')` — это ноль, и незаполненное
  // поле формы превратилось бы в фильтр «цена от 0 до 0».
  const text = raw.trim()
  if (text.length === 0) return undefined

  const value = Number(text)
  return Number.isFinite(value) && value >= 0 ? value : undefined
}

export const auctionFiltersSchema = z.object({
  cargo_num: param(readText),
  auc_type: param(readEnumList<AuctionTypeFilter>(new Set(FILTER_AUCTION_TYPES))),
  auction_status: param(readEnumList<AuctionStatus>(new Set(FILTER_AUCTION_STATUSES))),
  my_status: param(readEnumList<TradingStatusFilter>(new Set(FILTER_TRADING_STATUSES))),
  load_city: param(readCity),
  unload_city: param(readCity),
  load_date_from: param(readDay),
  load_date_to: param(readDay),
  is_available: param(readFlag),
  is_bidder: param(readFlag),
  price_from: param(readMoney),
  price_to: param(readMoney),
})

export type _FiltersSchemaMatchesType = Expect<
  Equal<z.infer<typeof auctionFiltersSchema>, AuctionListFilters>
>

/**
 * Перечень полей. Задан кортежем, а не `Object.keys(schema.shape)`: `Object.keys`
 * по типизации возвращает `string[]`, и превращение его в ключи потребовало бы
 * приведения типа. Полнота кортежа проверяется на компиляции — как и у enum-таблиц.
 */
export const FILTER_KEYS = [
  'cargo_num',
  'auc_type',
  'auction_status',
  'my_status',
  'load_city',
  'unload_city',
  'load_date_from',
  'load_date_to',
  'is_available',
  'is_bidder',
  'price_from',
  'price_to',
] as const
export type _FilterKeysComplete = Expect<
  Equal<(typeof FILTER_KEYS)[number], keyof AuctionListFilters>
>

/**
 * Починка парных значений. Проверить это полем нельзя: в схеме каждое поле разбирается
 * независимо, а «от больше чем до» — свойство пары.
 *
 * Перевёрнутая пара сбрасывается целиком, а не меняется местами: пользователь мог
 * ошибиться в любом из двух полей, и догадка «он имел в виду наоборот» так же вероятна,
 * как «он ошибся в одном поле». Пустой фильтр честнее выдуманного.
 */
export function repairFilterRanges<T extends AuctionListFilters>(search: T): T {
  const repaired = { ...search }

  if (
    repaired.price_from !== undefined &&
    repaired.price_to !== undefined &&
    repaired.price_from > repaired.price_to
  ) {
    repaired.price_from = undefined
    repaired.price_to = undefined
  }

  if (
    repaired.load_date_from !== undefined &&
    repaired.load_date_to !== undefined &&
    repaired.load_date_from > repaired.load_date_to
  ) {
    // Даты в формате `YYYY-MM-DD` сравниваются как строки — на то он и ISO.
    repaired.load_date_from = undefined
    repaired.load_date_to = undefined
  }

  return repaired
}

/** Только поля фильтров, без пагинации и прочих search-параметров страницы. */
export function pickFilters(search: AuctionListFilters): AuctionListFilters {
  const filters: AuctionListFilters = {}

  for (const key of FILTER_KEYS) {
    // `Object.assign`, а не присваивание по ключу: при обходе кортежа ключ и значение
    // теряют связь друг с другом, и прямое присваивание потребовало бы приведения типа.
    if (search[key] !== undefined) Object.assign(filters, { [key]: search[key] })
  }

  return filters
}

/** Сколько фильтров задано. Нужно кнопке «Фильтры» на мобильном и кнопке сброса. */
export function countActiveFilters(filters: AuctionListFilters): number {
  return FILTER_KEYS.reduce((count, key) => (filters[key] === undefined ? count : count + 1), 0)
}

/**
 * Сброс. Поля перечислены явно и со значением `undefined`, а не собраны циклом:
 * роутер вычищает из адреса именно те ключи, которые пришли с `undefined`, поэтому
 * пропущенное поле осталось бы в ссылке. `satisfies` не даст забыть новое.
 */
export const EMPTY_FILTERS = {
  cargo_num: undefined,
  auc_type: undefined,
  auction_status: undefined,
  my_status: undefined,
  load_city: undefined,
  unload_city: undefined,
  load_date_from: undefined,
  load_date_to: undefined,
  is_available: undefined,
  is_bidder: undefined,
  price_from: undefined,
  price_to: undefined,
} satisfies Record<keyof AuctionListFilters, undefined>
