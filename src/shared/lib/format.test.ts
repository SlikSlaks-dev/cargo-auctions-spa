import { describe, expect, it } from 'vitest'

import {
  currencySymbol,
  EM_DASH,
  NBSP,
  formatDate,
  formatDateTime,
  formatDistance,
  formatInnKpp,
  formatMoney,
  formatPricePerKm,
  formatText,
  formatTimeLeft,
  formatVolume,
  formatWeight,
} from './format'

describe('валюта', () => {
  it('код 643 приводится к рублю', () => {
    // Контракт отдаёт ISO 4217 numeric: строкой в payment, числом в cargo.
    expect(currencySymbol('643')).toBe('₽')
    expect(currencySymbol(643)).toBe('₽')
  })

  it('отсутствие кода трактуется как рубль', () => {
    expect(currencySymbol(null)).toBe('₽')
    expect(currencySymbol(undefined)).toBe('₽')
  })

  it('незнакомый код показывается как есть, а не подменяется', () => {
    expect(currencySymbol('999')).toBe('999')
  })
})

describe('неразрывные пробелы', () => {
  it('между числом и единицей стоит неразрывный пробел', () => {
    // Иначе «84 000» и «₽» разъезжаются по разным строкам при переносе.
    expect(formatMoney(84_000)).toContain('\u00A0₽')
    expect(formatWeight(18.5)).toContain('\u00A0т')
    expect(formatPricePerKm(16.39)).toContain('\u00A0₽/км')
  })
})

describe('деньги', () => {
  it('форматируются целыми с разделителем разрядов', () => {
    // Разделитель разрядов даёт Intl, пробел перед знаком валюты — наш NBSP.
    expect(formatMoney(84_000)).toBe(`84\u00A0000${NBSP}₽`)
  })

  it('отсутствие цены даёт прочерк, а не ноль', () => {
    expect(formatMoney(null)).toBe(EM_DASH)
    expect(formatMoney(undefined)).toBe(EM_DASH)
  })

  it('ноль остаётся нулём: цена может быть нулевой осмысленно', () => {
    expect(formatMoney(0)).toBe(`0${NBSP}₽`)
  })

  it('NaN не протекает в интерфейс', () => {
    expect(formatMoney(Number.NaN)).toBe(EM_DASH)
  })
})

describe('цена за км', () => {
  it('ноль означает «расстояние неизвестно» и показывается прочерком', () => {
    // Формула контракта: current_no_vat / distance, ноль при distance = 0.
    // Показать «0 ₽/км» значило бы соврать про цену.
    expect(formatPricePerKm(0)).toBe(EM_DASH)
  })

  it('значащая цена показывается с двумя знаками', () => {
    expect(formatPricePerKm(16.39)).toBe(`16,39${NBSP}₽/км`)
  })

  it('null даёт прочерк', () => {
    expect(formatPricePerKm(null)).toBe(EM_DASH)
  })
})

describe('вес, объём, расстояние', () => {
  it('форматируются с единицами', () => {
    expect(formatWeight(18.5)).toBe(`18,5${NBSP}т`)
    expect(formatVolume(60)).toBe(`60${NBSP}м³`)
    expect(formatDistance(1500)).toBe(`1\u00A0500${NBSP}км`)
  })

  it('отсутствие даёт прочерк', () => {
    expect(formatWeight(null)).toBe(EM_DASH)
    expect(formatVolume(undefined)).toBe(EM_DASH)
  })

  it('нулевое расстояние — это «нет данных»', () => {
    expect(formatDistance(0)).toBe(EM_DASH)
  })
})

describe('даты', () => {
  it('ISO со смещением разбирается', () => {
    expect(formatDate('2026-08-03T09:00:00+03:00')).toBe('03.08.2026')
  })

  it('дата со временем показывает часы и минуты', () => {
    expect(formatDateTime('2026-08-03T09:05:00Z')).toMatch(/03\.08\.2026/u)
  })

  it('неразбираемая строка даёт прочерк, а не Invalid Date', () => {
    expect(formatDate('не дата')).toBe(EM_DASH)
    expect(formatDate('')).toBe(EM_DASH)
    expect(formatDate(null)).toBe(EM_DASH)
  })
})

describe('остаток времени торгов', () => {
  const now = new Date('2026-07-30T12:00:00Z')

  it('показывает часы и минуты', () => {
    expect(formatTimeLeft('2026-07-30T14:15:00Z', now)).toBe(`2${NBSP}ч 15${NBSP}мин`)
  })

  it('показывает дни, когда их больше одного', () => {
    expect(formatTimeLeft('2026-08-01T15:00:00Z', now)).toBe(`2${NBSP}д 3${NBSP}ч`)
  })

  it('меньше часа — только минуты', () => {
    expect(formatTimeLeft('2026-07-30T12:40:00Z', now)).toBe(`40${NBSP}мин`)
  })

  it('прошедшее время — завершённые торги, а не отрицательный остаток', () => {
    expect(formatTimeLeft('2026-07-30T11:00:00Z', now)).toBe('Торги завершены')
  })

  it('отсутствие даты даёт прочерк', () => {
    expect(formatTimeLeft(null, now)).toBe(EM_DASH)
  })
})

describe('текст и реквизиты', () => {
  it('пустая строка контракта показывается прочерком', () => {
    // BetItem.cancel_reason, contact_phone, organization_name документированы как
    // «пустая строка если не задано».
    expect(formatText('')).toBe(EM_DASH)
    expect(formatText('   ')).toBe(EM_DASH)
  })

  it('значащий текст обрезается по краям', () => {
    expect(formatText('  ООО «Перевозчик»  ')).toBe('ООО «Перевозчик»')
  })

  it('ИНН и КПП показываются вместе, КПП необязателен', () => {
    expect(formatInnKpp('7700000000', '770001001')).toBe('7700000000 / 770001001')
    expect(formatInnKpp('7700000000', null)).toBe('7700000000')
    expect(formatInnKpp('', '770001001')).toBe(EM_DASH)
  })
})
