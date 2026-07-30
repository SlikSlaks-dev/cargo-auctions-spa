import { z } from 'zod'

import {
  aucTypeSchema,
  auctionStatusSchema,
  bidMeasurementTypeSchema,
  dateTimeSchema,
  tradingStatusSchema,
} from '@/shared/contract/schemas'

import { docsSchema, loadingTypesSchema } from './common.dto'

/**
 * Разбор ответа `POST /auctions/list`.
 *
 * Ключевая особенность: ни в одной схеме `AuctionListItem*` контракт не объявляет
 * `required` — ни одного поля во всём дереве. Поэтому здесь `.optional()` практически
 * везде, и это не перестраховка, а точное следование схеме. Детальная страница
 * разбирается строже, потому что у `AuctionShowResponse` девять обязательных полей.
 */

export const auctionListItemMainSchema = z.object({
  id: z.number().optional(),
  cargo_num: z.string().optional(),
  // В отличие от детальной, здесь формат `date-time` в схеме не указан.
  cargo_date: dateTimeSchema.optional(),
  auc_type: aucTypeSchema.optional(),
  order_uid: z.string().optional(),
  created_at: dateTimeSchema.optional(),
  priority_sort: z.number().optional(),
  is_assembly: z.boolean().optional(),
  price_per_km: z.number().nullable().optional(),
})

export const auctionListItemOrganizerSchema = z.object({
  subscriber_id: z.number().optional(),
  organization_id: z.number().optional(),
  organization_name: z.string().optional(),
  organization_inn: z.string().optional(),
  organization_kpp: z.string().optional(),
  // Флага скрытия организации в детальной схеме нет — только здесь.
  is_hide_organization: z.boolean().optional(),
})

export const auctionListItemRoutePointSchema = z.object({
  city: z.string().optional(),
  address: z.string().optional(),
  date: dateTimeSchema.optional(),
  city_gc_id: z.number().optional(),
  points_count: z.number().optional(),
})

export const auctionListItemRouteSchema = z.object({
  load: auctionListItemRoutePointSchema.optional(),
  unload: auctionListItemRoutePointSchema.optional(),
})

export const auctionListItemCargoCarSchema = z.object({
  type: z.string().optional(),
  weight: z.number().optional(),
  volume: z.number().optional(),
  width: z.number().optional(),
  length: z.number().optional(),
  height: z.number().optional(),
})

export const auctionListItemCargoSchema = z.object({
  // Название, вес и объём есть только в списке: в `AuctionShowCargo` их нет вообще.
  name: z.string().optional(),
  weight: z.number().optional(),
  volume: z.number().optional(),
  body_type: z.string().optional(),
  truck_count: z.number().optional(),
  is_cargo: z.boolean().optional(),
  is_international: z.boolean().optional(),
  containered: z.boolean().optional(),
  incoterms: z.string().optional(),
  conics: z.number().optional(),
  belts: z.number().optional(),
  adr: z.number().optional(),
  coupling: z.boolean().optional(),
  air_pass: z.boolean().optional(),
  low_loader: z.boolean().optional(),
  additional_load: z.boolean().optional(),
  temp_from: z.number().optional(),
  temp_to: z.number().optional(),
  loading_types: loadingTypesSchema.optional(),
  docs: docsSchema.optional(),
  // `oneOf: [$ref] + nullable` — требований к ТС может не быть вовсе.
  car: auctionListItemCargoCarSchema.nullable().optional(),
})

export const auctionListItemTradingPriceSchema = z.object({
  start: z.number().optional(),
  current: z.number().optional(),
  current_no_vat: z.number().optional(),
})

export const auctionListItemTradingYourSchema = z.object({
  bet: z.boolean().optional(),
  last_bet: z.number().nullable().optional(),
})

export const auctionListItemTradingSchema = z.object({
  status: auctionStatusSchema.optional(),
  status_mobile: tradingStatusSchema.optional(),
  start_time: dateTimeSchema.optional(),
  stop_time: dateTimeSchema.optional(),
  bid_measurement_type: bidMeasurementTypeSchema.nullable().optional(),
  can_set_bet: z.boolean().optional(),
  allow_counter_bets: z.boolean().optional(),
  hide_points_address_and_contacts: z.boolean().optional(),
  direction: z.string().optional(),
  comment: z.string().optional(),
  is_bidder: z.boolean().optional(),
  is_available: z.boolean().optional(),
  is_accredited: z.boolean().optional(),
  is_favorite: z.boolean().optional(),
  // Оба поля объявлены как `oneOf: [$ref] + nullable`: цены и своей ставки может
  // не быть целиком, поэтому у карточки три состояния, а не два.
  price: auctionListItemTradingPriceSchema.nullable().optional(),
  your: auctionListItemTradingYourSchema.nullable().optional(),
  red_bet_with_vat: z.boolean().optional(),
  red_bet_no_vat: z.boolean().optional(),
  is_last_bet_with_vat: z.boolean().optional(),
})

export const auctionListItemPaymentSchema = z.object({
  form: z.string().optional(),
  // ISO 4217 numeric строкой: «643», а не «RUB».
  currency_code: z.string().optional(),
  consignor: z.string().optional(),
  consignee: z.string().optional(),
})

export const auctionListItemSchema = z.object({
  main: auctionListItemMainSchema.optional(),
  organizer: auctionListItemOrganizerSchema.optional(),
  route: auctionListItemRouteSchema.optional(),
  cargo: auctionListItemCargoSchema.optional(),
  trading: auctionListItemTradingSchema.optional(),
  payment: auctionListItemPaymentSchema.optional(),
})

export const auctionListMetaSchema = z.object({
  current_page: z.number().optional(),
  from: z.number().optional(),
  last_page: z.number().optional(),
  per_page: z.number().optional(),
  to: z.number().optional(),
  total: z.number().optional(),
})

export const auctionListResponseSchema = z.object({
  data: z.array(auctionListItemSchema).optional(),
  meta: auctionListMetaSchema.optional(),
})

export type AuctionListItemDto = z.infer<typeof auctionListItemSchema>
export type AuctionListMetaDto = z.infer<typeof auctionListMetaSchema>
export type AuctionListResponseDto = z.infer<typeof auctionListResponseSchema>
