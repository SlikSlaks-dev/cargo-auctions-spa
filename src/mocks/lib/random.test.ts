import { describe, expect, it } from 'vitest'

import { createRandom } from './random'

describe('детерминированность', () => {
  it('одинаковый сид даёт одинаковую последовательность', () => {
    const first = createRandom(42)
    const second = createRandom(42)
    const take = (random: ReturnType<typeof createRandom>) =>
      Array.from({ length: 10 }, () => random.next())

    expect(take(first)).toEqual(take(second))
  })

  it('разные сиды дают разные последовательности', () => {
    expect(createRandom(1).next()).not.toBe(createRandom(2).next())
  })
})

describe('диапазоны', () => {
  it('next остаётся в [0, 1)', () => {
    const random = createRandom(7)
    for (let index = 0; index < 500; index += 1) {
      const value = random.next()
      expect(value).toBeGreaterThanOrEqual(0)
      expect(value).toBeLessThan(1)
    }
  })

  it('int включает оба конца диапазона', () => {
    const random = createRandom(11)
    const seen = new Set<number>()
    for (let index = 0; index < 500; index += 1) {
      seen.add(random.int(1, 3))
    }
    expect([...seen].sort()).toEqual([1, 2, 3])
  })

  it('int на вырожденном диапазоне возвращает единственное значение', () => {
    expect(createRandom(3).int(5, 5)).toBe(5)
  })

  it('float округляется до заданной точности', () => {
    const random = createRandom(5)
    for (let index = 0; index < 100; index += 1) {
      const value = random.float(0, 10, 2)
      expect(value).toBeGreaterThanOrEqual(0)
      expect(value).toBeLessThanOrEqual(10)
      // Свойство «значение равно собственному округлению до двух знаков».
      // Сравнивать `Math.round(value * 100)` с `value * 100` нельзя: для 2.2
      // произведение даёт 220.00000000000003, и проверка не сойдётся никогда.
      expect(value).toBe(Math.round(value * 100) / 100)
    }
  })
})

describe('pick', () => {
  it('возвращает только элементы переданного массива', () => {
    const random = createRandom(13)
    const items = ['a', 'b', 'c'] as const
    for (let index = 0; index < 100; index += 1) {
      expect(items).toContain(random.pick(items))
    }
  })

  it('на пустом массиве бросает понятную ошибку', () => {
    expect(() => createRandom(1).pick([])).toThrow('пустом массиве')
  })
})

describe('chance', () => {
  it('вероятность 0 никогда, вероятность 1 всегда', () => {
    const random = createRandom(17)
    for (let index = 0; index < 100; index += 1) {
      expect(random.chance(0)).toBe(false)
      expect(random.chance(1)).toBe(true)
    }
  })
})
