import { z } from 'zod'

import {
  aucTypeSchema,
  auctionStatusSchema,
  bidMeasurementTypeSchema,
  dateTimeSchema,
  operationTypeSchema,
  paymentDelayTypeSchema,
  tradingStatusSchema,
} from '@/shared/contract/schemas'

import { docsSchema, loadingTypesSchema } from './common.dto'

/**
 * Разбор ответа `GET /auctions/{auctionUuid}`.
 *
 * В отличие от списка, здесь корневой объект имеет девять обязательных полей: `main`,
 * `organizer`, `contacts`, `cargo`, `trading`, `payment`, `assembly`, `routes`,
 * `admitted_organizations`. Поэтому корень разбирается строго — отсутствие любого из
 * них означает сломанный контракт, а не «данных нет». Поля внутри вложенных объектов
 * по-прежнему опциональны: `required` в них контракт не объявляет.
 */

export const auctionShowMainSchema = z.object({
  id: z.number().optional(),
  cargo_num: z.string().optional(),
  // Здесь формат `date-time` объявлен, в списке у того же поля — нет.
  cargo_date: dateTimeSchema.optional(),
  order_uid: z.string().optional(),
  auc_type: aucTypeSchema.optional(),
  created_at: dateTimeSchema.optional(),
})

export const auctionShowOrganizerSchema = z.object({
  subscriber_id: z.number().optional(),
  subscriber_code: z.string().optional(),
  infobase_code: z.string().optional(),
  organization_name: z.string().optional(),
  organization_inn: z.string().optional(),
  organization_kpp: z.string().optional(),
  organization_id: z.number().optional(),
  // Флага `is_hide_organization` здесь нет — он существует только в списке.
})

export const contactSchema = z.object({
  name: z.string().nullable().optional(),
  phone: z.string().nullable().optional(),
  work_phone: z.string().nullable().optional(),
  uid: z.string().nullable().optional(),
  email: z.string().nullable().optional(),
})

export const routePointLocationSchema = z.object({
  city_name: z.string().optional(),
  city_full_name: z.string().optional(),
  city_gc_id: z.number().optional(),
  loading_address: z.string().optional(),
  lon: z.number().optional(),
  lat: z.number().optional(),
})

/**
 * Вес, объём и габариты приходят строками — «строковое представление с 3 знаками».
 * Разбираем как строки и приводим к числам в маппере через `parseDecimal`: здесь ещё
 * не время терять информацию о том, что именно прислал бэкенд.
 */
export const routePointCargoSchema = z.object({
  name: z.string().optional(),
  package_name: z.string().optional(),
  weight: z.string().optional(),
  volume: z.string().optional(),
  length: z.string().optional(),
  width: z.string().optional(),
  height: z.string().optional(),
  oversized: z.boolean().optional(),
  package_amount: z.number().nullable().optional(),
})

export const routePointContactSchema = z.object({
  name: z.string().optional(),
  phone: z.string().optional(),
})

export const routePointSchema = z.object({
  row_num: z.number().optional(),
  op_type: operationTypeSchema.optional(),
  start_date: dateTimeSchema.optional(),
  end_date: dateTimeSchema.optional(),
  comment: z.string().nullable().optional(),
  contractor: z.string().optional(),
  contractor_inn: z.string().optional(),
  location: routePointLocationSchema.optional(),
  cargo: routePointCargoSchema.optional(),
  contact: routePointContactSchema.optional(),
})

export const carRequirementsSchema = z.object({
  type: z.string().optional(),
  weight: z.number().nullable().optional(),
  volume: z.number().nullable().optional(),
  width: z.number().nullable().optional(),
  length: z.number().nullable().optional(),
  height: z.number().nullable().optional(),
})

/**
 * Груза как такового здесь нет: ни названия, ни веса, ни объёма — только цена,
 * расстояние и требования. Название и вес собираются из `routes[].cargo` в маппере.
 */
export const auctionShowCargoSchema = z.object({
  // Цена груза — строка, а не число. Скрывается флагом `no_view_cargo_price`.
  price: z.string().optional(),
  // Валюта здесь числом, а в `payment.currency_code` — строкой. Два представления.
  currency: z.number().nullable().optional(),
  is_international: z.boolean().optional(),
  distance: z.number().nullable().optional(),
  truck_count: z.number().optional(),
  body_type: z.string().optional(),
  temp_from: z.number().nullable().optional(),
  temp_to: z.number().nullable().optional(),
  conics: z.number().nullable().optional(),
  belts: z.number().nullable().optional(),
  adr: z.number().nullable().optional(),
  coupling: z.boolean().nullable().optional(),
  air_pass: z.boolean().nullable().optional(),
  low_loader: z.boolean().nullable().optional(),
  additional_load: z.boolean().nullable().optional(),
  containered: z.boolean().optional(),
  container_type: z.string().nullable().optional(),
  container_size: z.string().nullable().optional(),
  loading_types: loadingTypesSchema.optional(),
  docs: docsSchema.optional(),
  // `nullable: true` объявлен на самой схеме `CarRequirements`, а не на этом поле:
  // в контракте здесь стоит простой `$ref`, по которому nullable не виден. Из всех
  // схем так устроены только две — `CarRequirements` и `PaymentDelayType`.
  car: carRequirementsSchema.nullable().optional(),
})

export const auctionShowPaymentSchema = z.object({
  condition: z.string().nullable().optional(),
  condition_predefined: z.string().nullable().optional(),
  form: z.string().optional(),
  delay: z.number().nullable().optional(),
  // Сам enum `PaymentDelayType` объявлен nullable на уровне схемы.
  delay_type: paymentDelayTypeSchema.nullable().optional(),
  currency_code: z.string().optional(),
  prepay: z.string().nullable().optional(),
})

/**
 * Тринадцать ценовых полей, из них двенадцать nullable. У `available`, `min`, `max`
 * и `step` в схеме нет ни описания, ни ограничений — только пример. Именно из-за этого
 * схема валидации ставки собирается функцией от DTO, а не задаётся константой.
 */
export const auctionShowTradingPriceSchema = z.object({
  start: z.number().nullable().optional(),
  start_no_vat: z.number().nullable().optional(),
  current: z.number().nullable().optional(),
  current_no_vat: z.number().nullable().optional(),
  available: z.number().nullable().optional(),
  available_no_vat: z.number().nullable().optional(),
  min: z.number().nullable().optional(),
  min_no_vat: z.number().nullable().optional(),
  max: z.number().nullable().optional(),
  max_no_vat: z.number().nullable().optional(),
  step: z.number().nullable().optional(),
  step_no_vat: z.number().nullable().optional(),
  // Единственное не-nullable поле: `current_no_vat / distance`, ноль при distance = 0.
  price_per_km: z.number().optional(),
})

/** У `winner_confirm`, `winner_counter_mode` и `coefficient` описаний в схеме нет. */
export const auctionShowTradingSettingsSchema = z.object({
  prolong_after_bet: z.number().nullable().optional(),
  winner_confirm: z.number().nullable().optional(),
  winner_counter_mode: z.number().nullable().optional(),
  transmission_time_in: z.number().nullable().optional(),
  coefficient: z.number().nullable().optional(),
})

export const auctionShowTradingYourSchema = z.object({
  bet: z.boolean().optional(),
  last_bet: z.number().nullable().optional(),
  last_bet_with_vat: z.number().nullable().optional(),
  win: z.boolean().optional(),
})

export const auctionShowTradingSchema = z.object({
  status: auctionStatusSchema.optional(),
  status_mobile: tradingStatusSchema.optional(),
  start_time: dateTimeSchema.optional(),
  stop_time: dateTimeSchema.optional(),
  bid_measurement_type: bidMeasurementTypeSchema.optional(),
  can_set_bet: z.boolean().optional(),
  allow_counter_bets: z.boolean().optional(),
  // Объявлено и здесь, и в корне ответа. Приоритет контракт не задаёт.
  hide_bets_history: z.boolean().optional(),
  hide_places: z.boolean().optional(),
  no_view_cargo_price: z.boolean().optional(),
  hide_points_address_and_contacts: z.boolean().optional(),
  is_bidder: z.boolean().optional(),
  is_favorite: z.boolean().optional(),
  is_last_bet_with_vat: z.boolean().nullable().optional(),
  red_bet_with_vat: z.boolean().optional(),
  red_bet_no_vat: z.boolean().optional(),
  send_deal_before_load: z.boolean().optional(),
  chat_id: z.string().nullable().optional(),
  price: auctionShowTradingPriceSchema.optional(),
  your: auctionShowTradingYourSchema.optional(),
  settings: auctionShowTradingSettingsSchema.optional(),
})

export const assemblySchema = z.object({
  num: z.string().nullable().optional(),
  date: z.string().nullable().optional(),
})

export const admittedOrganizationSchema = z.object({
  id: z.number().optional(),
  inn: z.string().optional(),
  is_main: z.boolean().optional(),
  name: z.string().optional(),
  full_name: z.string().optional(),
  site: z.string().nullable().optional(),
  subscriber_id: z.number().optional(),
  subscriber_code: z.string().optional(),
  subscriber_role: z.string().nullable().optional(),
  infobase_code: z.string().optional(),
  infobase_address: z.string().nullable().optional(),
  nalog_key: z.string().nullable().optional(),
  hide_me: z.boolean().optional(),
  current_vat_rate: z.string().nullable().optional(),
})

export const auctionDetailResponseSchema = z.object({
  main: auctionShowMainSchema,
  organizer: auctionShowOrganizerSchema,
  contacts: z.array(contactSchema),
  cargo: auctionShowCargoSchema,
  trading: auctionShowTradingSchema,
  payment: auctionShowPaymentSchema,
  assembly: assemblySchema,
  routes: z.array(routePointSchema),
  admitted_organizations: z.array(admittedOrganizationSchema),
  // Единственное необязательное поле корня — и оно дублирует `trading.hide_bets_history`.
  hide_bets_history: z.boolean().optional(),
})

export type AuctionDetailDto = z.infer<typeof auctionDetailResponseSchema>
export type AuctionShowTradingDto = z.infer<typeof auctionShowTradingSchema>
export type AuctionShowTradingPriceDto = z.infer<typeof auctionShowTradingPriceSchema>
export type RoutePointDto = z.infer<typeof routePointSchema>
