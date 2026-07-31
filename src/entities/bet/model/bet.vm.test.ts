import { describe, expect, it } from 'vitest'

import { betListResponseSchema } from './bet.dto'
import { toBetListVm } from './bet.vm'

/**
 * Маппер истории ставок. Проверяется то, что контракт кодирует не значениями, а
 * соглашениями: пустая строка вместо `null`, ноль вместо «не задан», и количество
 * участников, которого в ответе нет вовсе.
 */
function toVm(bets: Record<string, unknown>[]) {
  return toBetListVm(betListResponseSchema.parse({ bets }))
}

describe('маппер ставок: «пустые» значения контракта', () => {
  it('пустые строки становятся отсутствием значения', () => {
    // Схема сама документирует: `''` — это «не задано», а не пустой текст.
    const vm = toVm([
      { id: 1, organization_name: '', contact_phone: '', cancel_reason: '', run_number: 0 },
    ])
    const bet = vm.bets[0]

    expect(bet?.organizationName).toBeNull()
    expect(bet?.contactPhone).toBeNull()
    expect(bet?.cancelReason).toBeNull()
    expect(bet?.runNumber).toBeNull()
  })

  it('заполненные значения остаются как есть', () => {
    const vm = toVm([
      { id: 1, organization_name: 'ООО «Перевозчик»', cancel_reason: 'снята заказчиком' },
    ])

    expect(vm.bets[0]?.organizationName).toBe('ООО «Перевозчик»')
    expect(vm.bets[0]?.cancelReason).toBe('снята заказчиком')
  })

  it('цена берётся из корня, а при её отсутствии — из price_info', () => {
    // Контракт дублирует цену в двух местах и не обещает, что заполнены оба.
    const fromRoot = toVm([{ id: 1, price_with_vat: 100_000 }])
    expect(fromRoot.bets[0]?.priceWithVat).toBe(100_000)

    const fromInfo = toVm([{ id: 2, price_info: { price_with_vat: 90_000 } }])
    expect(fromInfo.bets[0]?.priceWithVat).toBe(90_000)
  })
})

describe('маппер ставок: количество участников', () => {
  it('две ставки одной организации — один участник', () => {
    const vm = toVm([
      { id: 1, organization_id: 10, price_with_vat: 100_000 },
      { id: 2, organization_id: 10, price_with_vat: 95_000 },
      { id: 3, organization_id: 11, price_with_vat: 99_000 },
    ])

    expect(vm.participantsCount).toBe(2)
    expect(vm.activeCount).toBe(3)
  })

  it('отменённые ставки в участниках не считаются', () => {
    const vm = toVm([
      { id: 1, organization_id: 10 },
      { id: 2, organization_id: 11, is_rejected: true },
    ])

    expect(vm.participantsCount).toBe(1)
    expect(vm.rejectedCount).toBe(1)
  })

  it('ставки без организации считаются разными участниками', () => {
    // Схлопывать безымянные в одного значило бы занижать число участников.
    const vm = toVm([{ id: 1 }, { id: 2 }])

    expect(vm.participantsCount).toBe(2)
  })

  it('пустой список даёт нули, а не ошибку', () => {
    expect(toVm([])).toEqual({ bets: [], participantsCount: 0, activeCount: 0, rejectedCount: 0 })
  })
})

describe('маппер ставок: порядок', () => {
  it('ставки идут по месту, отменённые — в конце', () => {
    const vm = toVm([
      { id: 1, place: 2 },
      { id: 2, place: null, is_rejected: true },
      { id: 3, place: 1 },
    ])

    expect(vm.bets.map((bet) => bet.id)).toEqual([3, 1, 2])
  })

  it('без мест порядок определяется временем', () => {
    // `hide_places` обнуляет место у всех ставок — таблица не должна становиться
    // случайной перестановкой.
    const vm = toVm([
      { id: 1, place: null, created_at: '2026-03-05T12:00:00+03:00' },
      { id: 2, place: null, created_at: '2026-03-05T09:00:00+03:00' },
    ])

    expect(vm.bets.map((bet) => bet.id)).toEqual([2, 1])
  })
})
