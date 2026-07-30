import { z } from 'zod'

import { dateTimeSchema } from '@/shared/contract/schemas'

/**
 * Разбор ответа `GET /auctions/{auctionUuid}/bets`.
 *
 * Обязательное поле у корня одно — `bets`. Внутри `BetItem` контракт `required`
 * не объявляет, поэтому все поля опциональны.
 *
 * Отдельно стоит отметить три поля, где отсутствие данных передаётся не через `null`:
 * `cancel_reason` («пустая строка если не отменена»), `contact_phone` и
 * `organization_name` («пустая строка если не задано»), плюс `run_number` («0 если
 * не задан»). Здесь они разбираются как есть, приведение к `null` — в маппере.
 */

export const betItemPriceInfoSchema = z.object({
  price_with_vat: z.number().nullable().optional(),
  price_no_vat: z.number().nullable().optional(),
  payment_type: z.string().nullable().optional(),
  vat_rate: z.string().nullable().optional(),
})

export const betItemSchema = z.object({
  id: z.number().optional(),
  created_at: dateTimeSchema.optional(),
  auction_id: z.number().optional(),
  subscriber_id: z.number().optional(),
  contact_name: z.string().optional(),
  contact_phone: z.string().optional(),
  price_with_vat: z.number().optional(),
  price_no_vat: z.number().optional(),
  organization_id: z.number().optional(),
  organization_inn: z.string().optional(),
  organization_name: z.string().optional(),
  transporter_comment: z.string().nullable().optional(),
  // «Отклонена» по описанию схемы; отдельного признака «отменена» контракт не даёт,
  // хотя `cancel_reason` называется причиной отмены.
  is_rejected: z.boolean().optional(),
  is_counter: z.boolean().optional(),
  // Может быть скрыто флагом `hide_places` из детальной.
  place: z.number().nullable().optional(),
  is_win: z.boolean().optional(),
  run_number: z.number().optional(),
  cancel_reason: z.string().optional(),
  price_info: betItemPriceInfoSchema.optional(),
})

export const betListResponseSchema = z.object({
  bets: z.array(betItemSchema),
})

export type BetItemDto = z.infer<typeof betItemSchema>
export type BetListResponseDto = z.infer<typeof betListResponseSchema>
