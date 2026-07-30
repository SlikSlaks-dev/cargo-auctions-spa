/**
 * Детерминированный генератор псевдослучайных чисел.
 *
 * `Math.random` в моках недопустим: проверяющий должен видеть тот же набор данных,
 * что и я, иначе описанные в README сценарии не воспроизводятся. Алгоритм — mulberry32:
 * тридцать строк, без зависимостей, ровное распределение для наших целей.
 */
export type Random = {
  /** Дробное в [0, 1). */
  next: () => number
  /** Целое в [min, max] включительно. */
  int: (min: number, max: number) => number
  /** Дробное в [min, max), округлённое до `decimals` знаков. */
  float: (min: number, max: number, decimals?: number) => number
  /** Элемент массива. Пустой массив — ошибка программиста, не данных. */
  pick: <T>(items: readonly T[]) => T
  /** `true` с заданной вероятностью. */
  chance: (probability: number) => boolean
}

export function createRandom(seed: number): Random {
  let state = seed

  const next = (): number => {
    state = (state + 0x6d2b79f5) | 0
    let t = Math.imul(state ^ (state >>> 15), 1 | state)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4_294_967_296
  }

  const int = (min: number, max: number): number => min + Math.floor(next() * (max - min + 1))

  const float = (min: number, max: number, decimals = 2): number => {
    const factor = 10 ** decimals
    return Math.round((min + next() * (max - min)) * factor) / factor
  }

  const pick = <T>(items: readonly T[]): T => {
    const item = items[int(0, items.length - 1)]
    if (item === undefined) {
      throw new Error('createRandom.pick вызван на пустом массиве')
    }
    return item
  }

  const chance = (probability: number): boolean => next() < probability

  return { next, int, float, pick, chance }
}
