import { describe, expect, it } from 'vitest'

import { cn } from './cn'

describe('cn', () => {
  it('склеивает классы через пробел', () => {
    expect(cn('px-2', 'py-1')).toBe('px-2 py-1')
  })

  it('отбрасывает ложные значения', () => {
    expect(cn('px-2', false, null, undefined, '')).toBe('px-2')
  })

  it('поддерживает условные объекты и массивы', () => {
    expect(cn(['px-2', { 'font-bold': true, italic: false }])).toBe('px-2 font-bold')
  })

  it('конфликт Tailwind разрешает в пользу последнего значения', () => {
    expect(cn('px-2', 'px-4')).toBe('px-4')
  })

  it('внешний className перебивает базовый', () => {
    const base = 'rounded border border-slate-200'
    expect(cn(base, 'border-red-500')).toBe('rounded border border-red-500')
  })
})
