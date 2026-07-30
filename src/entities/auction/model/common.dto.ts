import { z } from 'zod'

/**
 * Фрагменты, встречающиеся и в списке, и в детальной.
 *
 * В контракте они объявлены дважды под разными именами — `AuctionListItemCargoDocs`
 * и `Docs`, `AuctionListItemCargoLoadingType` и `LoadingTypes` — но с идентичным
 * набором полей. Держим по одной схеме на форму, чтобы список и детальная не зависели
 * друг от друга.
 */

export const loadingTypesSchema = z.object({
  side: z.boolean().optional(),
  top: z.boolean().optional(),
  rear: z.boolean().optional(),
  full: z.boolean().optional(),
})

export const docsSchema = z.object({
  tir: z.boolean().optional(),
  cmr: z.boolean().optional(),
  t1: z.boolean().optional(),
  med: z.boolean().optional(),
})
