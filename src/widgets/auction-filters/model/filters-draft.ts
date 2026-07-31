import {
  auctionFiltersSchema,
  repairFilterRanges,
  type AuctionListFilters,
} from '@/entities/auction/model/list-filters'
import type { AuctionStatus, AuctionTypeFilter, TradingStatusFilter } from '@/shared/contract/enums'

/**
 * Черновик формы фильтров.
 *
 * Форма не может работать прямо на `AuctionListFilters`: пока пользователь набирает
 * цену, в поле лежит `"12"`, а потом `"12 "` и `""` — всё это ещё не числа. Поэтому
 * у формы своё представление, где числа и даты остаются строками, а множественные
 * значения — массивами.
 *
 * Обратное преобразование делает **та же самая схема разбора, что и разбор адреса**.
 * Это главная причина, по которой черновик выглядит именно так: правило «пустая строка
 * — это отсутствие фильтра», «цена не может быть отрицательной», «неизвестный город
 * отбрасывается» описано ровно один раз и работает одинаково для ввода руками и для
 * ссылки, присланной коллегой.
 */
export type FiltersDraft = {
  cargo_num: string
  auc_type: AuctionTypeFilter[]
  auction_status: AuctionStatus[]
  my_status: TradingStatusFilter[]
  load_city: string
  unload_city: string
  load_date_from: string
  load_date_to: string
  is_available: boolean
  is_bidder: boolean
  price_from: string
  price_to: string
}

export function toDraft(filters: AuctionListFilters): FiltersDraft {
  return {
    cargo_num: filters.cargo_num ?? '',
    auc_type: filters.auc_type ?? [],
    auction_status: filters.auction_status ?? [],
    my_status: filters.my_status ?? [],
    load_city: filters.load_city ?? '',
    unload_city: filters.unload_city ?? '',
    load_date_from: filters.load_date_from ?? '',
    load_date_to: filters.load_date_to ?? '',
    is_available: filters.is_available ?? false,
    is_bidder: filters.is_bidder ?? false,
    price_from: filters.price_from === undefined ? '' : String(filters.price_from),
    price_to: filters.price_to === undefined ? '' : String(filters.price_to),
  }
}

/**
 * Черновик → фильтры.
 *
 * Снятый флажок превращается в `undefined`, а не в `false`: `is_available: false`
 * означало бы «показать только недоступные», то есть фильтр, которого пользователь
 * не просил. Задание требует один флажок, а не переключатель на три положения.
 */
export function fromDraft(draft: FiltersDraft): AuctionListFilters {
  return repairFilterRanges(
    auctionFiltersSchema.parse({
      ...draft,
      is_available: draft.is_available ? true : undefined,
      is_bidder: draft.is_bidder ? true : undefined,
    }),
  )
}

/** Переключение одного значения в множественном фильтре. */
export function toggleValue<T>(values: readonly T[], value: T, checked: boolean): T[] {
  return checked ? [...values, value] : values.filter((item) => item !== value)
}

/**
 * Границы диапазона введены наоборот. Схема такую пару молча сбрасывает — это
 * безопасный откат для чужой ссылки, но для только что набранного значения молчание
 * выглядит поломкой, поэтому форма предупреждает заранее.
 */
export function isRangeInverted(from: string, to: string): boolean {
  if (from === '' || to === '') return false
  const start = Number(from)
  const end = Number(to)
  if (Number.isFinite(start) && Number.isFinite(end)) return start > end
  return from > to
}
