import { describe, expect, it } from 'vitest'

import { emptyToNull, parseDecimal, sumNullable, zeroToNull } from './normalize'

describe('emptyToNull', () => {
  it('пустую строку приводит к null', () => {
    expect(emptyToNull('')).toBeNull()
  })

  it('строку из пробелов приводит к null', () => {
    expect(emptyToNull('   ')).toBeNull()
  })

  it('обрезает края у значащей строки', () => {
    expect(emptyToNull('  ООО «Перевозчик»  ')).toBe('ООО «Перевозчик»')
  })

  it('null и undefined приводит к null', () => {
    expect(emptyToNull(null)).toBeNull()
    expect(emptyToNull(undefined)).toBeNull()
  })

  it('не путает строку «0» с отсутствием значения', () => {
    expect(emptyToNull('0')).toBe('0')
  })
})

describe('zeroToNull', () => {
  it('ноль приводит к null', () => {
    expect(zeroToNull(0)).toBeNull()
  })

  it('отрицательный ноль тоже приводит к null', () => {
    expect(zeroToNull(-0)).toBeNull()
  })

  it('значащие числа не трогает', () => {
    expect(zeroToNull(0.5)).toBe(0.5)
    expect(zeroToNull(-3)).toBe(-3)
  })

  it('null и undefined приводит к null', () => {
    expect(zeroToNull(null)).toBeNull()
    expect(zeroToNull(undefined)).toBeNull()
  })
})

describe('parseDecimal', () => {
  it('разбирает строку с тремя знаками из маршрутной точки', () => {
    expect(parseDecimal('12.500')).toBe(12.5)
    expect(parseDecimal('0.001')).toBe(0.001)
  })

  it('ноль остаётся нулём: решение «ноль как нет данных» принимает вызывающий', () => {
    expect(parseDecimal('0')).toBe(0)
    expect(parseDecimal('0.000')).toBe(0)
  })

  it('принимает запятую как десятичный разделитель', () => {
    expect(parseDecimal('12,5')).toBe(12.5)
  })

  it('игнорирует пробелы в роли разделителя разрядов', () => {
    expect(parseDecimal('1 234.5')).toBe(1234.5)
    // Неразрывный и узкий неразрывный пробелы заданы escape-последовательностями:
    // литералами они невидимы в коде и ломают no-irregular-whitespace.
    expect(parseDecimal('1\u00A0234,50')).toBe(1234.5)
    expect(parseDecimal('1\u202F234.50')).toBe(1234.5)
  })

  it('на неразбираемом значении возвращает null, а не NaN', () => {
    expect(parseDecimal('не число')).toBeNull()
    expect(parseDecimal('12.5.7')).toBeNull()
    expect(parseDecimal('')).toBeNull()
    expect(parseDecimal('   ')).toBeNull()
  })

  it('число на входе пропускает как есть', () => {
    expect(parseDecimal(42)).toBe(42)
  })

  it('нечисловые значения числового типа отсекает', () => {
    expect(parseDecimal(Number.NaN)).toBeNull()
    expect(parseDecimal(Number.POSITIVE_INFINITY)).toBeNull()
  })

  it('null и undefined приводит к null', () => {
    expect(parseDecimal(null)).toBeNull()
    expect(parseDecimal(undefined)).toBeNull()
  })
})

describe('sumNullable', () => {
  it('суммирует, пропуская отсутствующие', () => {
    expect(sumNullable([1, null, 2, undefined, 3])).toBe(6)
  })

  it('пустой список и список без значений дают null', () => {
    expect(sumNullable([])).toBeNull()
    expect(sumNullable([null, undefined])).toBeNull()
  })

  it('сумма нулей остаётся нулём, а не превращается в null', () => {
    // Важно для агрегации веса по точкам маршрута: «сумма равна нулю» и
    // «слагаемых не было» — разные ситуации.
    expect(sumNullable([0, 0])).toBe(0)
  })
})
