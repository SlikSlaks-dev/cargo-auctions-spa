import { describe, expect, it } from 'vitest'

import { auctionListSearchSchema, resolveListSearch, toPageParam } from './search-params'

function parse(search: Record<string, unknown>) {
  return auctionListSearchSchema.parse(search)
}

function paginate(search: Record<string, unknown>) {
  return resolveListSearch(parse(search))
}

describe('номер страницы в адресе', () => {
  it('первая страница из ссылки убирается', () => {
    // Иначе достаточно сходить на вторую страницу и вернуться, чтобы `?page=1`
    // осел в адресе навсегда — при том что показывает он то же, что чистый `/auctions`.
    expect(toPageParam(1)).toBeUndefined()
  })

  it('остальные страницы остаются', () => {
    expect(toPageParam(2)).toBe(2)
    expect(toPageParam(7)).toBe(7)
  })
})

describe('разбор search-параметров списка: пагинация', () => {
  it('пустой адрес даёт значения по умолчанию', () => {
    expect(paginate({})).toEqual({ page: 1, perPage: 20 })
  })

  it('числа приходят из адреса строками и приводятся к числам', () => {
    expect(paginate({ page: '3', perPage: '50' })).toEqual({ page: 3, perPage: 50 })
  })

  it('мусор в адресе не роняет страницу, а откатывается к умолчанию', () => {
    // Ссылка может прийти откуда угодно — падать на чужом адресе приложение не должно.
    expect(paginate({ page: 'абв' }).page).toBe(1)
    expect(paginate({ page: '-5' }).page).toBe(1)
    expect(paginate({ page: '1.5' }).page).toBe(1)
    expect(paginate({ page: null }).page).toBe(1)
  })

  it('слишком большой размер страницы откатывается к умолчанию', () => {
    expect(paginate({ perPage: '1000' }).perPage).toBe(20)
  })

  it('разбор не выбрасывает исключений ни на каком входе', () => {
    // `.catch` обязан покрывать любые значения: адрес — это пользовательский ввод.
    for (const value of ['', '0', 'NaN', 'Infinity', '[]', '{}', 'null']) {
      expect(() => auctionListSearchSchema.parse({ page: value, perPage: value })).not.toThrow()
    }
  })
})

describe('разбор search-параметров списка: фильтры', () => {
  it('пустой адрес не задаёт ни одного фильтра', () => {
    const search = parse({})

    expect(search.cargo_num).toBeUndefined()
    expect(search.auc_type).toBeUndefined()
    expect(search.auction_status).toBeUndefined()
    expect(search.my_status).toBeUndefined()
    expect(search.is_available).toBeUndefined()
    expect(search.price_from).toBeUndefined()
  })

  it('номер заявки обрезается по краям, пустой и слишком длинный отбрасываются', () => {
    expect(parse({ cargo_num: '  00000001059 ' }).cargo_num).toBe('00000001059')
    expect(parse({ cargo_num: '   ' }).cargo_num).toBeUndefined()
    expect(parse({ cargo_num: 'x'.repeat(65) }).cargo_num).toBeUndefined()
  })

  it('незнакомое значение перечисления выбрасывается, а знакомые остаются', () => {
    // Главное свойство разбора: одно устаревшее значение в чужой ссылке не должно
    // обнулять остальные фильтры — иначе пользователь видит не тот список.
    expect(parse({ auc_type: ['Up', 'Sideways', 'Down'] }).auc_type).toEqual(['Up', 'Down'])
    expect(parse({ auction_status: ['Auction', 'Unknown'] }).auction_status).toEqual(['Auction'])
    expect(parse({ my_status: ['Leading', 'ChoosingWinner'] }).my_status).toEqual(['Leading'])
  })

  it('`Unknown` в типе аукциона недоступен: контракт его в фильтре не принимает', () => {
    expect(parse({ auc_type: ['Unknown'] }).auc_type).toBeUndefined()
  })

  it('одиночное значение принимается наравне с массивом, повторы схлопываются', () => {
    expect(parse({ auc_type: 'Up' }).auc_type).toEqual(['Up'])
    expect(parse({ auc_type: ['Up', 'Up'] }).auc_type).toEqual(['Up'])
  })

  it('город принимается только из справочника', () => {
    expect(parse({ load_city: 'Казань' }).load_city).toBe('Казань')
    // Незнакомый город дал бы пустой список, неотличимый от поломки.
    expect(parse({ load_city: 'Хогсмид' }).load_city).toBeUndefined()
    expect(parse({ unload_city: 42 }).unload_city).toBeUndefined()
  })

  it('дата принимается только в формате `YYYY-MM-DD` и только существующая', () => {
    expect(parse({ load_date_from: '2026-03-05' }).load_date_from).toBe('2026-03-05')
    expect(parse({ load_date_from: '05.03.2026' }).load_date_from).toBeUndefined()
    // Формат верный, а даты не существует: февраль без 31-го числа.
    expect(parse({ load_date_from: '2026-02-31' }).load_date_from).toBeUndefined()
    expect(parse({ load_date_to: '2026-13-01' }).load_date_to).toBeUndefined()
  })

  it('флаги читаются и из булева значения, и из строки адреса', () => {
    expect(parse({ is_available: true }).is_available).toBe(true)
    expect(parse({ is_bidder: 'true' }).is_bidder).toBe(true)
    expect(parse({ is_bidder: 'false' }).is_bidder).toBe(false)
    expect(parse({ is_bidder: 'yes' }).is_bidder).toBeUndefined()
  })

  it('цена принимается неотрицательным числом, остальное отбрасывается', () => {
    expect(parse({ price_from: '50000' }).price_from).toBe(50_000)
    expect(parse({ price_from: 0 }).price_from).toBe(0)
    expect(parse({ price_from: '-1' }).price_from).toBeUndefined()
    expect(parse({ price_to: 'дорого' }).price_to).toBeUndefined()
  })

  it('пустое поле цены не превращается в ноль', () => {
    // `Number('')` — это ноль, поэтому незаполненная форма отправляла бы
    // фильтр «цена от 0 до 0» и показывала пустой список.
    expect(parse({ price_from: '', price_to: '' }).price_from).toBeUndefined()
    expect(parse({ price_from: '   ' }).price_from).toBeUndefined()
  })

  it('перевёрнутый диапазон цены сбрасывается целиком', () => {
    // Менять границы местами нельзя: ошибка могла быть в любом из двух полей.
    const search = parse({ price_from: '100', price_to: '10' })

    expect(search.price_from).toBeUndefined()
    expect(search.price_to).toBeUndefined()
  })

  it('перевёрнутый диапазон дат сбрасывается целиком', () => {
    const search = parse({ load_date_from: '2026-03-10', load_date_to: '2026-03-01' })

    expect(search.load_date_from).toBeUndefined()
    expect(search.load_date_to).toBeUndefined()
  })

  it('одна сторона диапазона задаётся без второй', () => {
    expect(parse({ price_from: '100' }).price_from).toBe(100)
    expect(parse({ load_date_to: '2026-03-01' }).load_date_to).toBe('2026-03-01')
  })

  it('разбор фильтров не выбрасывает исключений ни на каком входе', () => {
    const junk: unknown[] = [null, undefined, 0, -1, '', 'абв', [], {}, [{}], [null], true]

    for (const value of junk) {
      expect(() =>
        auctionListSearchSchema.parse({
          cargo_num: value,
          auc_type: value,
          auction_status: value,
          my_status: value,
          load_city: value,
          unload_city: value,
          load_date_from: value,
          load_date_to: value,
          is_available: value,
          is_bidder: value,
          price_from: value,
          price_to: value,
        }),
      ).not.toThrow()
    }
  })
})
