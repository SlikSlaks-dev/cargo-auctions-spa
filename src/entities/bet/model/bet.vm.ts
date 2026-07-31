import { emptyToNull, zeroToNull } from '@/shared/lib/normalize'

import type { BetItemDto, BetListResponseDto } from './bet.dto'

/**
 * Приведение истории ставок к виду таблицы.
 *
 * Здесь сходятся три вещи, которых в ответе нет напрямую:
 *
 * 1. **«Пустые» значения.** Схема сама документирует, что `organization_name`,
 *    `contact_phone` и `cancel_reason` приходят пустой строкой, а `run_number` —
 *    нулём, когда данных нет. Без приведения к `null` таблица покажет пустые ячейки
 *    и «рейс №0».
 * 2. **Количество участников.** В `BetListResponse` его нет вовсе — есть только
 *    массив ставок. Считается как число уникальных организаций среди неотменённых
 *    ставок: перевозчик, подавший две ставки, остаётся одним участником, а отменённая
 *    ставка участием не считается.
 * 3. **Порядок.** Контракт порядок не гарантирует. Сортировка — по месту, отменённые
 *    в конец: место у них `null`, и вперемешку с активными они читаются как ошибка.
 *
 * Чего здесь нет и быть не может — признака «моя ставка». Клиент не знает своего
 * `subscriber_id`: схемы авторизации в контракте нет, эндпоинта «о себе» тоже.
 * Своя ставка показывается отдельно, из `trading.your` детальной.
 */

export type BetVm = {
  key: string
  id: number | null
  createdAt: string | null
  /** `null` — место скрыто флагом `hide_places` либо ставка отменена. */
  place: number | null
  isWin: boolean
  isRejected: boolean
  /** Причина отмены; пустая строка контракта означает «причины нет». */
  cancelReason: string | null
  isCounter: boolean
  priceWithVat: number | null
  priceNoVat: number | null
  paymentType: string | null
  vatRate: string | null
  organizationId: number | null
  organizationName: string | null
  organizationInn: string | null
  contactName: string | null
  contactPhone: string | null
  transporterComment: string | null
  runNumber: number | null
}

export type BetListVm = {
  bets: BetVm[]
  /** Уникальные организации среди неотменённых ставок. */
  participantsCount: number
  activeCount: number
  rejectedCount: number
}

function toBetVm(dto: BetItemDto, index: number): BetVm {
  return {
    key: `${String(dto.id ?? 'bet')}-${String(index)}`,
    id: dto.id ?? null,
    createdAt: emptyToNull(dto.created_at),
    place: dto.place ?? null,
    isWin: dto.is_win === true,
    isRejected: dto.is_rejected === true,
    cancelReason: emptyToNull(dto.cancel_reason),
    isCounter: dto.is_counter === true,
    // Цены дублируются в корне и в `price_info`. Берём корневые, а `price_info`
    // используем как запасной источник: контракт не обещает, что заполнены обе пары.
    priceWithVat: dto.price_with_vat ?? dto.price_info?.price_with_vat ?? null,
    priceNoVat: dto.price_no_vat ?? dto.price_info?.price_no_vat ?? null,
    paymentType: emptyToNull(dto.price_info?.payment_type),
    vatRate: emptyToNull(dto.price_info?.vat_rate),
    organizationId: dto.organization_id ?? null,
    organizationName: emptyToNull(dto.organization_name),
    organizationInn: emptyToNull(dto.organization_inn),
    contactName: emptyToNull(dto.contact_name),
    contactPhone: emptyToNull(dto.contact_phone),
    transporterComment: emptyToNull(dto.transporter_comment),
    runNumber: zeroToNull(dto.run_number),
  }
}

/** Отменённые — в конец, остальные по месту; без места — по времени. */
function compareBets(left: BetVm, right: BetVm): number {
  if (left.isRejected !== right.isRejected) return left.isRejected ? 1 : -1

  if (left.place !== null && right.place !== null) return left.place - right.place
  if (left.place !== null) return -1
  if (right.place !== null) return 1

  return (left.createdAt ?? '').localeCompare(right.createdAt ?? '')
}

export function toBetListVm(dto: BetListResponseDto): BetListVm {
  const bets = dto.bets.map(toBetVm).sort(compareBets)
  const active = bets.filter((bet) => !bet.isRejected)

  const organizations = new Set(
    active.map((bet, index) => {
      // Считаем по `organization_id`; ИНН — запасной ключ, если идентификатора нет.
      // Ставка без обоих признаков считается отдельным участником: иначе все
      // безымянные схлопнулись бы в одного и число участников оказалось бы занижено.
      if (bet.organizationId !== null) return `id:${String(bet.organizationId)}`
      if (bet.organizationInn !== null) return `inn:${bet.organizationInn}`
      return `unknown:${String(index)}`
    }),
  )

  return {
    bets,
    participantsCount: organizations.size,
    activeCount: active.length,
    rejectedCount: bets.length - active.length,
  }
}
