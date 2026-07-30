import { describe, expect, it } from 'vitest'

import { auctionListSearchSchema, resolveListSearch } from './search-params'

function parse(search: Record<string, unknown>) {
  return resolveListSearch(auctionListSearchSchema.parse(search))
}

describe('разбор search-параметров списка', () => {
  it('пустой адрес даёт значения по умолчанию', () => {
    expect(parse({})).toEqual({ page: 1, perPage: 20 })
  })

  it('числа приходят из адреса строками и приводятся к числам', () => {
    expect(parse({ page: '3', perPage: '50' })).toEqual({ page: 3, perPage: 50 })
  })

  it('мусор в адресе не роняет страницу, а откатывается к умолчанию', () => {
    // Ссылка может прийти откуда угодно — падать на чужом адресе приложение не должно.
    expect(parse({ page: 'абв' }).page).toBe(1)
    expect(parse({ page: '-5' }).page).toBe(1)
    expect(parse({ page: '1.5' }).page).toBe(1)
    expect(parse({ page: null }).page).toBe(1)
  })

  it('слишком большой размер страницы откатывается к умолчанию', () => {
    expect(parse({ perPage: '1000' }).perPage).toBe(20)
  })

  it('разбор не выбрасывает исключений ни на каком входе', () => {
    // `.catch` обязан покрывать любые значения: адрес — это пользовательский ввод.
    for (const value of ['', '0', 'NaN', 'Infinity', '[]', '{}', 'null']) {
      expect(() => auctionListSearchSchema.parse({ page: value, perPage: value })).not.toThrow()
    }
  })
})
